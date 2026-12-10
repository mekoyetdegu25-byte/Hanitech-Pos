import {adminLogin,pinLogin,logout,watchAuth} from "./js/auth.js";
import {initMenu,getMenu} from "./js/menu.js";
import {initTables,getTables} from "./js/tables.js";
import {initFinance} from "./js/finance.js";
import {initPayroll} from "./js/payroll.js";
import {initStaff} from "./js/staff.js";
import {initKitchen} from "./js/kitchen.js";
import {initWaiter,getOrders} from "./js/waiter.js";
import {createOrder,settleOrder} from "./js/orders.js";
import {el,money,today,escapeHtml,toast} from "./js/utils.js";
import {listen} from "./js/data.js";
import {renderCustomerPage} from "./js/customer.js";

const translations={en:{welcome:"Restaurant Management System",adminLogin:"Admin",staffLogin:"Staff PIN",kitchenLogin:"Kitchen",signIn:"Sign in",staffId:"Staff ID",pin:"4-digit PIN",kitchenCode:"Kitchen access ID",openKitchen:"Open Kitchen Screen",workspace:"WORKSPACE",dashboard:"Dashboard",orders:"Orders",tables:"Tables & QR",menu:"Menu",finance:"Finance",payroll:"Payroll",staff:"Staff",kitchen:"Kitchen",overview:"Business overview",overviewSub:"Live performance from your restaurant",todayIncome:"Today's income",todayExpenses:"Today's expenses",netProfit:"Net profit",openOrders:"Open orders",recentOrders:"Recent orders",viewAll:"View all"},am:{welcome:"የሬስቶራንት ማስተዳደሪያ ሲስተም",adminLogin:"አስተዳዳሪ",staffLogin:"የሰራተኛ PIN",kitchenLogin:"ኩሽና",signIn:"ግባ",staffId:"የሰራተኛ መለያ",pin:"4 አሃዝ PIN",kitchenCode:"የኩሽና መለያ",openKitchen:"የኩሽና ገጽ ክፈት",workspace:"ዋና ስራ",dashboard:"ዳሽቦርድ",orders:"ትዕዛዞች",tables:"ጠረጴዛዎችና QR",menu:"ሜኑ",finance:"ፋይናንስ",payroll:"ደመወዝ",staff:"ሰራተኞች",kitchen:"ኩሽና",overview:"የንግድ አጠቃላይ እይታ",overviewSub:"የሬስቶራንትዎ የቀጥታ አፈጻጸም",todayIncome:"የዛሬ ገቢ",todayExpenses:"የዛሬ ወጪ",netProfit:"ትርፍ",openOrders:"ያልተጠናቀቁ ትዕዛዞች",recentOrders:"የቅርብ ትዕዛዞች",viewAll:"ሁሉን እይ"}};
let session=null,started=false,allOrders=[],allExpenses=[];
const params=new URLSearchParams(location.search);
if(params.has("table")){renderCustomerPage(params.get("table"));}else{
document.querySelectorAll("[data-login]").forEach(b=>b.onclick=()=>{document.querySelectorAll(".login-tab").forEach(x=>x.classList.toggle("active",x===b));el("adminLoginForm").classList.toggle("hidden",b.dataset.login!=="admin");el("pinLoginForm").classList.toggle("hidden",b.dataset.login!=="staff");el("kitchenLoginForm").classList.toggle("hidden",b.dataset.login!=="kitchen");});
el("adminLoginForm").onsubmit=async e=>{e.preventDefault();try{session=await adminLogin(el("adminEmail").value,el("adminPassword").value);enterApp();}catch(err){el("loginError").textContent=err.message;}};
el("pinLoginForm").onsubmit=async e=>{e.preventDefault();try{session=await pinLogin(el("staffIdInput").value.trim(),el("staffPinInput").value,"staff");enterApp();}catch(err){el("loginError").textContent=err.message;}};
el("kitchenLoginForm").onsubmit=async e=>{e.preventDefault();try{session=await pinLogin(el("kitchenIdInput").value.trim(),el("kitchenPinInput").value,"kitchen");enterApp();}catch(err){el("loginError").textContent=err.message;}};
el("logoutBtn").onclick=async()=>{await logout();session=null;location.reload();};
el("languageSelect").onchange=e=>{document.documentElement.lang=e.target.value;document.querySelectorAll("[data-i18n]").forEach(n=>{const key=n.dataset.i18n;if(translations[e.target.value][key])n.textContent=translations[e.target.value][key];});};
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>el(b.dataset.close).close());
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>showPage(b.dataset.go));
el("mainNav").querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>showPage(b.dataset.page));
el("newOrderBtn").onclick=openOrderDialog;
el("orderCreateForm").onsubmit=submitOrder;
el("billForm").onsubmit=submitBill;
el("dashboardDate").value=today();el("dashboardDate").onchange=renderDashboard;
watchAuth(s=>{if(s&&!session){session=s;enterApp();}});
}
window.posSession=session;
function enterApp(){
  window.posSession=session;
  el("loginView").classList.add("hidden");
  el("appView").classList.remove("hidden");
  el("logoutBtn").classList.remove("hidden");
  el("userLabel").textContent=`${session.name} · ${session.role}`;
  if(!started){
    started=true;
    listen("orders",d=>{allOrders=d;renderDashboard();renderRecent();});
    if(["admin","cashier"].includes(session.role)){
      listen("expenses",d=>{allExpenses=d;renderDashboard();});
      initFinance();
      initStaff();
    }
    if(session.role==="admin"){
      initMenu(); initTables(); initPayroll(); initKitchen(); initWaiter();
    } else if(session.role==="waiter"){
      initMenu(); initTables(); initWaiter();
    } else if(session.role==="kitchen"){
      initKitchen();
    }
  }
  applyRole();
}
function applyRole(){const role=session.role;const allowed=role==="admin"?["dashboard","orders","tables","qr","menu","finance","payroll","staff","kitchen"]:role==="waiter"?["orders","tables","qr","menu"]:role==="cashier"?["dashboard","orders","finance","staff"]:["kitchen"];el("mainNav").querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("hidden",!allowed.includes(b.dataset.page)));showPage(allowed[0]);}
function showPage(page){if(session?.role!=="admin"&&!({waiter:["orders","tables","qr","menu"],cashier:["dashboard","orders","finance","staff"],kitchen:["kitchen"]}[session?.role]||[]).includes(page))return;document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));el(`page-${page}`).classList.remove("hidden");el("mainNav").querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));el("pageTitle").textContent=page==="qr"?"QR Generator":page==="tables"?"Tables & QR":page[0].toUpperCase()+page.slice(1);}
function renderDashboard(){const date=el("dashboardDate").value||today();const paid=allOrders.filter(o=>o.paymentStatus==="paid"&&(o.paidDate||o.createdDate)===date);const ex=allExpenses.filter(x=>x.date===date);const income=paid.reduce((s,o)=>s+Number(o.total||0),0),cost=ex.reduce((s,x)=>s+Number(x.amount||0),0);const open=allOrders.filter(o=>o.paymentStatus!=="paid");el("dashIncome").textContent=money(income);el("dashExpenses").textContent=money(cost);el("dashProfit").textContent=money(income-cost);el("dashOpen").textContent=open.length;}
function renderRecent(){el("recentOrders").innerHTML=`<table><thead><tr><th>Order</th><th>Table / type</th><th>Status</th><th>Total</th></tr></thead><tbody>${allOrders.slice(0,7).map(o=>`<tr><td>${o.id.slice(-7)}</td><td>${escapeHtml(o.tableCode||o.type)}</td><td>${o.status}</td><td>${money(o.total)}</td></tr>`).join("")}</tbody></table>`;}
function openOrderDialog(){
  const menu=getMenu();
  el("orderMenuPicker").innerHTML=menu.map(m=>`<div class="pick-item pick-item-custom"><div><b>${escapeHtml(m.name)}</b><br><small>Base: ${money(m.price)}</small>${(m.varieties||[]).length?`<label>Variety<select data-variety="${m.id}"><option value="">Choose variety</option>${m.varieties.map((v,i)=>`<option value="${i}">${escapeHtml(v.name)} — ${money(v.price)}</option>`).join("")}</select></label>`:""}${(m.addons||[]).length?`<div class="pick-addons"><small>Add-ons</small>${m.addons.map((a,i)=>`<label><input type="checkbox" data-addon-item="${m.id}" value="${i}"> ${escapeHtml(a.name)} (+${money(a.price)})</label>`).join("")}</div>`:""}</div><button type="button" data-pick="${m.id}">Add</button></div>`).join("");
  el("createOrderTable").innerHTML='<option value="">No table</option>'+getTables().map(t=>`<option value="${t.code}">${escapeHtml(t.name||t.code)}</option>`).join("");window.orderCart={};el("createOrderTotal").textContent=money(0);
  el("orderMenuPicker").querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>{const m=menu.find(x=>x.id===b.dataset.pick);const varietySelect=el("orderMenuPicker").querySelector(`[data-variety="${m.id}"]`);if(varietySelect&&varietySelect.value===""){toast(`Choose a variety for ${m.name}.`);return;}const variety=varietySelect?m.varieties[Number(varietySelect.value)]:null;const addons=[...el("orderMenuPicker").querySelectorAll(`[data-addon-item="${m.id}"]:checked`)].map(c=>m.addons[Number(c.value)]);const price=Number(variety?.price??m.price)+addons.reduce((sum,a)=>sum+Number(a.price||0),0);const key=[m.id,variety?.name||"",...addons.map(a=>a.name).sort()].join("|");window.orderCart[key]??={itemId:m.id,name:m.name,price,qty:0,variety:variety?.name||"",addons:addons.map(a=>({name:a.name,price:Number(a.price||0)}))};window.orderCart[key].qty++;el("createOrderTotal").textContent=money(Object.values(window.orderCart).reduce((sum,x)=>sum+x.price*x.qty,0));});
  el("orderDialog").showModal();
}
async function submitOrder(e){e.preventDefault();try{const items=Object.values(window.orderCart||{});const id=await createOrder({items,type:el("createOrderType").value,tableCode:el("createOrderTable").value||null,note:el("createOrderNote").value,createdBy:session.uid});el("orderDialog").close();toast(`Order ${id.slice(-7)} created.`);}catch(err){toast(err.message);}}
async function submitBill(e){e.preventDefault();try{await settleOrder({id:el("billOrderId").value,method:el("billMethod").value,received:Number(el("billReceived").value),paidBy:session.staffId||session.uid});el("billDialog").close();toast("Payment recorded.");}catch(err){toast(err.message);}}
