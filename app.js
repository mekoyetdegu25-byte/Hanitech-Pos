import { DEFAULT_MENU, DEFAULT_STAFF, DEFAULT_TABLES } from "./js/firebase-config.js";
import { createStore, playAlertChime } from "./js/store.js";
import { getDateKeys, formatETB, matchesPeriod } from "./js/date-utils.js";
import {
  subscribeAllCollections,
  callWaiterForTable,
  requestBillForTable,
  clearTableAlert,
  sendOrderToTable,
  settleTablePayment,
  addExpenseRecord,
  addStaffMember,
  addStaffAdvance,
  payStaffSalary,
  settleWaiterCash
} from "./js/firestore-service.js";

const initialTables = {};
DEFAULT_TABLES.forEach((tid, i) => {
  initialTables[tid] = {
    id: tid,
    tableNumber: tid,
    status: "free",
    callWaiter: false,
    billRequested: false,
    items: [],
    assignedWaiterId: i % 2 === 0 ? "w-01" : "w-02"
  };
});

const store = createStore({
  activeTab: "customer",
  period: "day",
  selectedTable: "T-01",
  activeWaiterId: "w-01",
  cart: [],
  tables: initialTables,
  menu: DEFAULT_MENU,
  staff: DEFAULT_STAFF,
  orders: [],
  expenses: [],
  settlements: []
});

// Support ?table=T-02 in URL for QR links
const urlParams = new URLSearchParams(window.location.search);
const qrTable = urlParams.get("table");
if (qrTable && initialTables[qrTable]) {
  store.setState({ selectedTable: qrTable });
}

window.appUI = {
  switchTab(tab) {
    store.setState({ activeTab: tab });
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    document.querySelectorAll("main > section").forEach((sec) => {
      sec.classList.toggle("hidden", sec.id !== `view-${tab}`);
    });
    render(store.getState());
  },

  setPeriod(period) {
    store.setState({ period });
    render(store.getState());
  },

  onTableChange(tableId) {
    store.setState({ selectedTable: tableId });
  },

  onWaiterChange(waiterId) {
    store.setState({ activeWaiterId: waiterId });
    render(store.getState());
  },

  addItemToCart(itemId) {
    const { menu, cart } = store.getState();
    const item = menu.find((m) => m.id === itemId);
    if (!item) return;
    const existing = cart.find((c) => c.id === item.id);
    const nextCart = existing
      ? cart.map((c) => (c.id === item.id ? { ...c, qty: c.qty + 1 } : c))
      : [...cart, { ...item, qty: 1 }];
    store.setState({ cart: nextCart });
    renderCustomer(store.getState());
  },

  changeCartQty(itemId, delta) {
    const nextCart = store.getState().cart
      .map((c) => (c.id === itemId ? { ...c, qty: c.qty + delta } : c))
      .filter((c) => c.qty > 0);
    store.setState({ cart: nextCart });
    renderCustomer(store.getState());
  },

  async callWaiter() {
    const { selectedTable } = store.getState();
    await callWaiterForTable(selectedTable, "ደንበኛ በQR ጠርቷል");
    playAlertChime();
    alert(`${selectedTable} አስተናጋጅ ጠርቷል።`);
  },

  async requestBill() {
    const { selectedTable } = store.getState();
    await requestBillForTable(selectedTable);
    playAlertChime();
    alert(`${selectedTable} ሂሳብ አምጣ ብሏል።`);
  },

  async submitOrder() {
    const { selectedTable, cart, staff, tables } = store.getState();
    if (!cart.length) return alert("መጀመሪያ ቢያንስ አንድ ምግብ/መጠጥ ይምረጡ።");

    const note = document.getElementById("orderNoteInput")?.value || "";
    const existingItems = tables[selectedTable]?.items || [];
    const mergedMap = new Map();

    [...existingItems, ...cart].forEach((it) => {
      const prev = mergedMap.get(it.id);
      if (prev) {
        mergedMap.set(it.id, { ...prev, qty: Number(prev.qty) + Number(it.qty) });
      } else {
        mergedMap.set(it.id, { ...it });
      }
    });

    const waiterId = tables[selectedTable]?.assignedWaiterId || "w-01";
    const waiter = staff.find((s) => s.id === waiterId);

    await sendOrderToTable({
      tableId: selectedTable,
      items: Array.from(mergedMap.values()),
      note,
      waiterId,
      waiterName: waiter?.name || "አስተናጋጅ",
      source: "customer_qr"
    });

    store.setState({ cart: [] });
    if (document.getElementById("orderNoteInput")) {
      document.getElementById("orderNoteInput").value = "";
    }
    playAlertChime();
    alert(`ትዕዛዝ ወደ ${selectedTable} ተልኳል።`);
    renderCustomer(store.getState());
  },

  async handleTableClick(tableId) {
    const { tables, activeWaiterId, staff } = store.getState();
    const t = tables[tableId] || { items: [] };
    if (t.callWaiter || t.billRequested) {
      await clearTableAlert(tableId);
    }

    const total = (t.items || []).reduce((s, x) => s + Number(x.price) * Number(x.qty), 0);
    if (!total) {
      alert(`${tableId} አሁን ክፍት (Free) ነው።`);
      return;
    }

    const summary = (t.items || []).map((i) => `• ${i.name} ×${i.qty} = ${i.price * i.qty} ብር`).join("\n");
    const method = prompt(
      `${tableId} ዝርዝር:\n${summary}\n\nጠቅላላ: ${total} ብር\nየመክፈያ ዘዴ ያስገቡ (cash / telebirr / bank):`,
      "cash"
    );
    if (!method) return;

    const waiter = staff.find((s) => s.id === activeWaiterId) || staff.find((s) => s.role === "waiter");
    await settleTablePayment({
      tableId,
      items: t.items,
      waiterId: waiter?.id || "w-01",
      waiterName: waiter?.name || "አስተናጋጅ",
      paymentMethod: method.trim().toLowerCase()
    });
    alert(`${tableId} ሂሳብ (${formatETB(total)}) በ ${method} ተከፍሏል።`);
  },

  async createExpense() {
    const title = document.getElementById("expTitleInput").value.trim();
    const category = document.getElementById("expCategorySelect").value;
    const amount = Number(document.getElementById("expAmountInput").value);
    if (!title || amount <= 0) return alert("የወጪ ምክንያት እና ትክክለኛ መጠን ያስገቡ።");

    await addExpenseRecord({ title, category, amount });
    document.getElementById("expTitleInput").value = "";
    document.getElementById("expAmountInput").value = "";
  },

  async createStaff() {
    const name = document.getElementById("staffNameInput").value.trim();
    const role = document.getElementById("staffRoleSelect").value;
    const pin = document.getElementById("staffPinInput").value.trim() || "1234";
    const baseSalary = Number(document.getElementById("staffSalaryInput").value);
    const advanceTaken = Number(document.getElementById("staffAdvanceInput").value || 0);
    if (!name || baseSalary <= 0) return alert("የሰራተኛ ስም እና መሰረታዊ ደሞዝ ያስገቡ።");

    await addStaffMember({ name, role, pin, baseSalary, advanceTaken });
    document.getElementById("staffNameInput").value = "";
    document.getElementById("staffSalaryInput").value = "";
    document.getElementById("staffAdvanceInput").value = "";
  },

  async addAdvance(staffId) {
    const member = store.getState().staff.find((s) => s.id === staffId);
    if (!member) return;
    const val = Number(prompt(`${member.name} የሚወስዱትን ቅድመ-ክፍያ (Advance) በብር ያስገቡ:`, "500"));
    if (!val || val <= 0) return;
    await addStaffAdvance(staffId, member.advanceTaken, val);
  },

  async paySalaryAction(staffId) {
    const member = store.getState().staff.find((s) => s.id === staffId);
    if (!member) return;
    const keys = getDateKeys();
    if (member.paidMonth === keys.monthKey) {
      return alert(`${member.name} የ${keys.monthKey} ደሞዝ ተከፍሏል።`);
    }
    const bonus = Number(prompt(`${member.name} ቦነስ/ኮሚሽን ካለ ያስገቡ (ከሌለ 0 ይተዉ):`, "0") || 0);
    const netPaid = await payStaffSalary(member, bonus);
    alert(`${member.name} ደሞዝ ${formatETB(netPaid)} ተከፍሎ በወጪ ተመዝግቧል።`);
  },

  async settleCashAction(waiterId, expectedCash) {
    const member = store.getState().staff.find((s) => s.id === waiterId);
    const submitted = Number(prompt(`${member?.name || waiterId} — የሚጠበቅ Cash: ${expectedCash} ብር\nየተረከቡትን Cash ያስገቡ:`, String(expectedCash)));
    if (Number.isNaN(submitted)) return;
    await settleWaiterCash({
      waiterId,
      waiterName: member?.name || waiterId,
      expectedCash,
      submittedCash: submitted
    });
    alert("የአስተናጋጅ ሂሳብ ማወራረጃ ተመዝግቧል።");
  },

  triggerChime: playAlertChime
};

function renderCustomer(state) {
  const selectEl = document.getElementById("qrTableSelect");
  if (selectEl) selectEl.value = state.selectedTable;

  const menuEl = document.getElementById("menuListContainer");
  menuEl.innerHTML = state.menu.map((m) => `
    <div class="menu-row">
      <div>
        <strong>${m.name}</strong>
        <div style="font-size:12px;color:var(--muted)">${m.category} • ${formatETB(m.price)}</div>
      </div>
      <button class="btn btn-ghost" onclick="appUI.addItemToCart('${m.id}')">+ ጨምር</button>
    </div>
  `).join("");

  const cartEl = document.getElementById("cartItemsContainer");
  if (!state.cart.length) {
    cartEl.innerHTML = `<div style="color:var(--muted);font-size:13.5px">ገና ምንም እቃ አልተመረጠም።</div>`;
    document.getElementById("cartSubtotalText").textContent = formatETB(0);
    return;
  }

  let total = 0;
  cartEl.innerHTML = state.cart.map((c) => {
    const line = Number(c.price) * Number(c.qty);
    total += line;
    return `
      <div class="menu-row">
        <div>
          <strong>${c.name}</strong>
          <div style="font-size:12px;color:var(--muted)">${formatETB(line)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          <button class="btn btn-ghost" style="padding:4px 9px" onclick="appUI.changeCartQty('${c.id}', -1)">-</button>
          <strong>${c.qty}</strong>
          <button class="btn btn-ghost" style="padding:4px 9px" onclick="appUI.changeCartQty('${c.id}', 1)">+</button>
        </div>
      </div>
    `;
  }).join("");

  document.getElementById("cartSubtotalText").textContent = formatETB(total);
}

function renderWaiter(state) {
  const keys = getDateKeys();
  const waiters = state.staff.filter((s) => s.role === "waiter");
  const selectEl = document.getElementById("waiterSelect");
  selectEl.innerHTML = waiters.map((w) => `<option value="${w.id}">${w.name} (PIN: ${w.pin || "****"})</option>`).join("");
  selectEl.value = state.activeWaiterId;

  const alertingTables = Object.values(state.tables)
    .filter((t) => t.callWaiter || t.billRequested)
    .map((t) => `${t.id}${t.billRequested ? " (ሂሳብ)" : " (ጥሪ)"}`);

  document.getElementById("waiterAlertsBanner").innerHTML = alertingTables.length
    ? `<span class="badge badge-alert">🔔 ማንቂያ: ${alertingTables.join(", ")}</span>`
    : `<span class="badge badge-ok">ሁሉም ጠረጴዛዎች የተረጋጉ ናቸው</span>`;

  const gridEl = document.getElementById("waiterTablesGrid");
  gridEl.innerHTML = Object.values(state.tables).map((t) => {
    const sum = (t.items || []).reduce((s, x) => s + Number(x.price) * Number(x.qty), 0);
    const isAlert = Boolean(t.callWaiter || t.billRequested);
    const cls = isAlert ? "alerting" : (sum > 0 ? "occupied" : "");
    const statusLabel = isAlert ? (t.billRequested ? "ሂሳብ ተጠይቋል" : "አስተናጋጅ ተጠርቷል") : (sum > 0 ? "ትዕዛዝ አለው" : "ነጻ (Free)");
    return `
      <div class="table-tile ${cls}" onclick="appUI.handleTableClick('${t.id}')">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong>${t.id}</strong>
          <span>${isAlert ? "🔔" : (sum > 0 ? "🍽️" : "⚪")}</span>
        </div>
        <div style="font-size:12px;color:var(--muted);margin-top:4px">${statusLabel}</div>
        <div style="font-size:16px;font-weight:700;margin-top:8px">${formatETB(sum)}</div>
      </div>
    `;
  }).join("");

  const todayPaid = state.orders.filter((o) => o.status === "paid" && o.dateKey === keys.dateKey);
  const cashBody = document.getElementById("waiterSettlementBody");
  cashBody.innerHTML = waiters.map((w) => {
    const mine = todayPaid.filter((o) => o.waiterId === w.id);
    const cashTotal = mine.filter((o) => o.paymentMethod === "cash").reduce((s, x) => s + Number(x.totalAmount || 0), 0);
    const digitalTotal = mine.filter((o) => o.paymentMethod !== "cash").reduce((s, x) => s + Number(x.totalAmount || 0), 0);
    const settledDoc = state.settlements.find((st) => st.waiterId === w.id && st.dateKey === keys.dateKey);

    return `
      <tr>
        <td><strong>${w.name}</strong></td>
        <td>${formatETB(cashTotal + digitalTotal)}</td>
        <td>${formatETB(cashTotal)}</td>
        <td>${formatETB(digitalTotal)}</td>
        <td><strong>${formatETB(cashTotal)}</strong></td>
        <td>
          ${settledDoc
            ? `<span class="badge badge-ok">ተረክቧል (${formatETB(settledDoc.submittedCash)})</span>`
            : `<button class="btn btn-accent" style="padding:6px 10px" onclick="appUI.settleCashAction('${w.id}', ${cashTotal})">Cash አስረክብ</button>`}
        </td>
      </tr>
    `;
  }).join("");
}

function renderFinance(state) {
  const keys = getDateKeys();
  const paidOrders = state.orders.filter((o) => o.status === "paid" && matchesPeriod(o, state.period, keys));
  const exps = state.expenses.filter((e) => matchesPeriod(e, state.period, keys));

  const totalIncome = paidOrders.reduce((s, x) => s + Number(x.totalAmount || 0), 0);
  const totalExpense = exps.reduce((s, x) => s + Number(x.amount || 0), 0);
  const netProfit = totalIncome - totalExpense;

  document.getElementById("kpiIncomeVal").textContent = formatETB(totalIncome);
  document.getElementById("kpiExpenseVal").textContent = formatETB(totalExpense);
  const profitEl = document.getElementById("kpiProfitVal");
  profitEl.textContent = formatETB(netProfit);
  profitEl.style.color = netProfit >= 0 ? "var(--accent)" : "var(--danger)";
  document.getElementById("kpiOrderCountVal").textContent = String(paidOrders.length);

  document.getElementById("expensesTableBody").innerHTML = exps.length
    ? exps.map((e) => `
        <tr>
          <td><strong>${e.title}</strong></td>
          <td><span class="badge ${e.category === "salary" ? "badge-warn" : "badge-alert"}">${e.category}</span></td>
          <td>${formatETB(e.amount)}</td>
          <td>${e.dateKey}</td>
        </tr>
      `).join("")
    : `<tr><td colspan="4" style="color:var(--muted)">በዚህ ጊዜ የተመዘገበ ወጪ የለም</td></tr>`;

  document.getElementById("paidOrdersTableBody").innerHTML = paidOrders.length
    ? paidOrders.map((o) => `
        <tr>
          <td><strong>${o.tableId}</strong></td>
          <td>${o.waiterName || "-"}</td>
          <td>${o.paymentMethod || "cash"}</td>
          <td><strong>${formatETB(o.totalAmount)}</strong></td>
        </tr>
      `).join("")
    : `<tr><td colspan="4" style="color:var(--muted)">በዚህ ጊዜ የተከፈለ ትዕዛዝ የለም</td></tr>`;
}

function renderPayroll(state) {
  const keys = getDateKeys();
  document.getElementById("payrollTableBody").innerHTML = state.staff.map((s) => {
    const base = Number(s.baseSalary || 0);
    const adv = Number(s.advanceTaken || 0);
    const net = Math.max(0, base - adv);
    const isPaid = s.paidMonth === keys.monthKey;

    return `
      <tr>
        <td><strong>${s.name}</strong></td>
        <td>${s.role}</td>
        <td>${formatETB(base)}</td>
        <td>${formatETB(adv)}</td>
        <td><strong>${formatETB(net)}</strong></td>
        <td>
          <span class="badge ${isPaid ? "badge-ok" : "badge-warn"}">
            ${isPaid ? `Paid (${keys.monthKey})` : "Unpaid"}
          </span>
        </td>
        <td style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-ghost" style="padding:6px 10px" onclick="appUI.addAdvance('${s.id}')">+ Advance</button>
          <button class="btn btn-accent" style="padding:6px 10px" ${isPaid ? "disabled" : ""} onclick="appUI.paySalaryAction('${s.id}')">ደሞዝ ክፈል</button>
        </td>
      </tr>
    `;
  }).join("");
}

function render(state) {
  renderCustomer(state);
  renderWaiter(state);
  renderFinance(state);
  renderPayroll(state);
}

subscribeAllCollections(
  (patch) => {
    store.setState((prev) => ({
      ...prev,
      ...patch,
      tables: patch.tables ? { ...prev.tables, ...patch.tables } : prev.tables
    }));
    render(store.getState());
  },
  (_mode, label) => {
    const badge = document.getElementById("connectionBadge");
    if (badge) badge.textContent = label;
  }
);

render(store.getState());
