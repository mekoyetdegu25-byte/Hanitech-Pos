import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  writeBatch,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { firebaseConfig, DEFAULT_MENU, DEFAULT_TABLES, DEFAULT_STAFF } from "./firebase-config.js";
import { getDateKeys } from "./date-utils.js";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

export function subscribeAllCollections(onData, onStatus) {
  try {
    onStatus?.("live", "Firestore Live • hanitech-pos-system");
  } catch (_) {}

  const unsubs = [];

  unsubs.push(
    onSnapshot(collection(db, "tables"), (snap) => {
      if (snap.empty) {
        seedInitialTables();
        return;
      }
      const tables = {};
      snap.forEach((d) => {
        tables[d.id] = { id: d.id, ...d.data() };
      });
      onData({ tables });
    })
  );

  unsubs.push(
    onSnapshot(collection(db, "menu"), (snap) => {
      if (snap.empty) {
        seedInitialMenu();
        return;
      }
      const menu = [];
      snap.forEach((d) => menu.push({ id: d.id, ...d.data() }));
      onData({ menu });
    })
  );

  unsubs.push(
    onSnapshot(collection(db, "staff"), (snap) => {
      if (snap.empty) {
        seedInitialStaff();
        return;
      }
      const staff = [];
      snap.forEach((d) => staff.push({ id: d.id, ...d.data() }));
      onData({ staff });
    })
  );

  unsubs.push(
    onSnapshot(collection(db, "orders"), (snap) => {
      const orders = [];
      snap.forEach((d) => orders.push({ id: d.id, ...d.data() }));
      orders.sort((a, b) => Number(b.createdAt?.seconds || 0) - Number(a.createdAt?.seconds || 0));
      onData({ orders });
    })
  );

  unsubs.push(
    onSnapshot(collection(db, "expenses"), (snap) => {
      const expenses = [];
      snap.forEach((d) => expenses.push({ id: d.id, ...d.data() }));
      expenses.sort((a, b) => Number(b.createdAt?.seconds || 0) - Number(a.createdAt?.seconds || 0));
      onData({ expenses });
    })
  );

  unsubs.push(
    onSnapshot(collection(db, "settlements"), (snap) => {
      const settlements = [];
      snap.forEach((d) => settlements.push({ id: d.id, ...d.data() }));
      onData({ settlements });
    })
  );

  return () => unsubs.forEach((u) => u());
}

export async function seedInitialTables() {
  const batch = writeBatch(db);
  DEFAULT_TABLES.forEach((tid, idx) => {
    const defaultWaiter = idx % 2 === 0 ? "w-01" : "w-02";
    batch.set(doc(db, "tables", tid), {
      tableNumber: tid,
      status: "free",
      callWaiter: false,
      billRequested: false,
      items: [],
      assignedWaiterId: defaultWaiter,
      updatedAt: serverTimestamp()
    }, { merge: true });
  });
  await batch.commit();
}

export async function seedInitialMenu() {
  const batch = writeBatch(db);
  DEFAULT_MENU.forEach((item) => {
    batch.set(doc(db, "menu", item.id), item, { merge: true });
  });
  await batch.commit();
}

export async function seedInitialStaff() {
  const batch = writeBatch(db);
  DEFAULT_STAFF.forEach((member) => {
    batch.set(doc(db, "staff", member.id), member, { merge: true });
  });
  await batch.commit();
}

export async function addMenuItem({ name, category, price }) {
  const id = `m-${Date.now()}`;
  const docData = {
    id,
    name: name.trim(),
    category: category.trim() || "ምግብ",
    price: Number(price),
    available: true
  };
  await setDoc(doc(db, "menu", id), docData);
  return docData;
}

export async function toggleMenuAvailability(itemId, currentAvailable) {
  await updateDoc(doc(db, "menu", itemId), {
    available: !currentAvailable
  });
}

export async function callWaiterForTable(tableId, reason = "አስተናጋጅ ጥሪ") {
  await setDoc(doc(db, "tables", tableId), {
    callWaiter: true,
    callReason: reason,
    updatedAt: serverTimestamp()
  }, { merge: true });
}

export async function requestBillForTable(tableId) {
  await setDoc(doc(db, "tables", tableId), {
    billRequested: true,
    status: "bill_requested",
    updatedAt: serverTimestamp()
  }, { merge: true });
}

export async function clearTableAlert(tableId) {
  await updateDoc(doc(db, "tables", tableId), {
    callWaiter: false,
    billRequested: false,
    updatedAt: serverTimestamp()
  });
}

export async function sendOrderToTable({ tableId, items, note = "", waiterId = "w-01", waiterName = "አበበ ከበደ", source = "customer_qr" }) {
  const cleanItems = items.map((i) => ({
    id: i.id,
    name: i.name,
    price: Number(i.price),
    qty: Number(i.qty),
    note: i.note || note || "",
    lineTotal: Number(i.price) * Number(i.qty)
  }));

  const keys = getDateKeys();
  const tableRef = doc(db, "tables", tableId);
  const subtotal = cleanItems.reduce((sum, x) => sum + x.lineTotal, 0);

  const batch = writeBatch(db);
  batch.set(tableRef, {
    tableNumber: tableId,
    status: "occupied",
    callWaiter: false,
    assignedWaiterId: waiterId,
    items: cleanItems,
    lastNote: note,
    updatedAt: serverTimestamp()
  }, { merge: true });

  const orderDocRef = doc(collection(db, "orders"));
  batch.set(orderDocRef, {
    tableId,
    waiterId,
    waiterName,
    source,
    items: cleanItems,
    note,
    totalAmount: subtotal,
    status: "open",
    paymentMethod: null,
    ...keys,
    createdAt: serverTimestamp()
  });

  await batch.commit();
  return orderDocRef.id;
}

export async function settleTablePayment({ tableId, items, waiterId, waiterName, paymentMethod }) {
  const totalAmount = (items || []).reduce((sum, x) => sum + Number(x.price) * Number(x.qty), 0);
  const keys = getDateKeys();
  const batch = writeBatch(db);

  const paidOrderRef = doc(collection(db, "orders"));
  batch.set(paidOrderRef, {
    tableId,
    waiterId,
    waiterName,
    source: "settlement",
    items: items || [],
    totalAmount,
    status: "paid",
    paymentMethod,
    ...keys,
    paidAt: serverTimestamp(),
    createdAt: serverTimestamp()
  });

  batch.set(doc(db, "tables", tableId), {
    status: "free",
    callWaiter: false,
    billRequested: false,
    items: [],
    lastNote: "",
    updatedAt: serverTimestamp()
  }, { merge: true });

  await batch.commit();
}

export async function addExpenseRecord({ title, category, amount, recordedBy = "Admin" }) {
  const keys = getDateKeys();
  return addDoc(collection(db, "expenses"), {
    title: title.trim(),
    category,
    amount: Number(amount),
    recordedBy,
    ...keys,
    createdAt: serverTimestamp()
  });
}

export async function addStaffMember({ name, role, pin, baseSalary, advanceTaken = 0 }) {
  const id = `st-${Date.now()}`;
  const member = {
    id,
    name: name.trim(),
    role,
    pin: String(pin || "1234").trim(),
    baseSalary: Number(baseSalary || 0),
    advanceTaken: Number(advanceTaken || 0),
    bonus: 0,
    paidMonth: "",
    active: true
  };
  await setDoc(doc(db, "staff", id), member);
  return member;
}

export async function addStaffAdvance(staffId, currentAdvance, addAmount) {
  await updateDoc(doc(db, "staff", staffId), {
    advanceTaken: Number(currentAdvance || 0) + Number(addAmount || 0)
  });
}

export async function payStaffSalary(staffMember, bonus = 0) {
  const keys = getDateKeys();
  const base = Number(staffMember.baseSalary || 0);
  const adv = Number(staffMember.advanceTaken || 0);
  const bon = Number(bonus || 0);
  const netPaid = Math.max(0, base + bon - adv);

  const batch = writeBatch(db);

  const payrollDocId = `${staffMember.id}_${keys.monthKey}`;
  batch.set(doc(db, "payroll", payrollDocId), {
    staffId: staffMember.id,
    staffName: staffMember.name,
    role: staffMember.role,
    monthKey: keys.monthKey,
    baseSalary: base,
    bonus: bon,
    advanceDeducted: adv,
    netPaid,
    paidAt: serverTimestamp()
  });

  batch.update(doc(db, "staff", staffMember.id), {
    paidMonth: keys.monthKey,
    advanceTaken: 0,
    bonus: 0
  });

  const expRef = doc(collection(db, "expenses"));
  batch.set(expRef, {
    title: `የደሞዝ ክፍያ - ${staffMember.name} (${keys.monthKey})`,
    category: "salary",
    amount: netPaid,
    recordedBy: "Payroll Module",
    ...keys,
    createdAt: serverTimestamp()
  });

  await batch.commit();
  return netPaid;
}

export async function settleWaiterCash({ waiterId, waiterName, expectedCash, submittedCash }) {
  const keys = getDateKeys();
  const exp = Number(expectedCash || 0);
  const sub = Number(submittedCash || 0);
  const docId = `${waiterId}_${keys.dateKey}`;

  await setDoc(doc(db, "settlements", docId), {
    waiterId,
    waiterName,
    expectedCash: exp,
    submittedCash: sub,
    variance: sub - exp,
    settled: true,
    ...keys,
    settledAt: serverTimestamp()
  }, { merge: true });
}
