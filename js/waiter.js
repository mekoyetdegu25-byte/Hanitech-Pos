import {listen,update} from "./data.js";
import {el,escapeHtml,money,toast} from "./utils.js";
import {settleOrder,setOrderStatus} from "./orders.js";
let orders=[];
export function initWaiter(){listen("orders",d=>{orders=d;render();});}
function render(){const list=orders.filter(o=>o.paymentStatus!=="paid");el("ordersList").innerHTML=list.map(o=>`<article class="data-card"><span class="tag ${o.status==="ready"?"green":"orange"}">${o.status}</span><h3>${escapeHtml(o.tableCode||o.type)}</h3><p>${escapeHtml(o.type)} · ${o.id.slice(-7)}</p><p>${(o.items||[]).map(i=>`${i.qty}× ${escapeHtml(i.name)}`).join(", ")}</p><p><b>${money(o.total)}</b></p>${o.note?`<p>${escapeHtml(o.note)}</p>`:""}<div class="card-actions"><button class="btn btn-light" data-status="served" data-id="${o.id}">Mark served</button><button class="btn btn-primary" data-bill="${o.id}">Request payment</button></div></article>`).join("")||'<div class="empty">No open orders.</div>';el("ordersList").querySelectorAll("[data-status]").forEach(b=>b.onclick=()=>setOrderStatus(b.dataset.id,"served"));el("ordersList").querySelectorAll("[data-bill]").forEach(b=>b.onclick=()=>{const o=orders.find(x=>x.id===b.dataset.bill);el("billOrderId").value=o.id;el("billAmount").textContent=money(o.total);el("billReceived").value=o.total;el("billDialog").showModal();});}
export function getOrders(){return orders;}
