import {add,listen,update} from "./data.js";
import {el,escapeHtml,toast} from "./utils.js";
let tables=[];
export function initTables(){
listen("tables",data=>{tables=data;render();renderQrGenerator();});
el("qrTableSelect").addEventListener("change",renderSelectedQr);
el("copyQrLink").onclick=async()=>{const value=el("qrLinkInput").value;if(!value)return;try{await navigator.clipboard.writeText(value);toast("QR link copied.");}catch{el("qrLinkInput").select();document.execCommand("copy");toast("QR link copied.");}};
el("printQrBtn").onclick=printSelectedQr;
el("downloadQrBtn").onclick=downloadSelectedQr;
document.querySelectorAll("[data-qr-style]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-qr-style]").forEach(x=>x.classList.toggle("active",x===b));renderSelectedQr();});
el("tableForm").addEventListener("submit",async e=>{e.preventDefault();const code=el("tableCode").value.trim().toUpperCase();try{await add("tables",{code,name:el("tableName").value.trim()||code,status:"available"});e.target.reset();toast("Table added.");}catch(err){toast(err.message);}});}
function render(){el("tablesGrid").innerHTML=tables.map(t=>`<article class="data-card"><span class="tag ${t.status==="available"?"green":"orange"}">${escapeHtml(t.status||"available")}</span><h3>${escapeHtml(t.name||t.code)}</h3><p>${escapeHtml(t.code)}</p><div class="qr-box" id="qr-${t.id}"></div><div class="card-actions"><button class="btn btn-light" data-print-qr="${t.id}">Print QR</button><button class="btn btn-ghost" data-table-reset="${t.id}">Set available</button></div></article>`).join("")||'<div class="empty">No tables yet.</div>';tables.forEach(t=>{const node=el(`qr-${t.id}`);if(node&&window.QRCode)new QRCode(node,{text:`${location.origin}${location.pathname}?table=${encodeURIComponent(t.code)}`,width:116,height:116});});el("tablesGrid").querySelectorAll("[data-print-qr]").forEach(b=>b.onclick=()=>{const card=b.closest(".data-card");const w=window.open("","_blank");w.document.write(`<html><body style="font-family:Arial;text-align:center;padding:30px">${card.querySelector("h3").textContent}<br>${card.querySelector(".qr-box").innerHTML}<p>${card.querySelector("p").textContent}</p><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();});el("tablesGrid").querySelectorAll("[data-table-reset]").forEach(b=>b.onclick=()=>update("tables",b.dataset.tableReset,{status:"available",currentOrderId:null}));}

function tableUrl(t){return `${location.origin}${location.pathname}?table=${encodeURIComponent(t.code)}`;}
function renderQrGenerator(){
 const select=el("qrTableSelect"),current=select.value;
 select.innerHTML='<option value="">Select a table</option>'+tables.map(t=>`<option value="${t.id}">${escapeHtml(t.name||t.code)} (${escapeHtml(t.code)})</option>`).join("");
 if(tables.some(t=>t.id===current))select.value=current;else if(tables.length)select.value=tables[0].id;
 el("qrTableCount").textContent=`${tables.length} tables`;
 el("qrTableGallery").innerHTML=tables.map(t=>`<article class="data-card"><div class="panel-head"><b>${escapeHtml(t.name||t.code)}</b><span class="tag green">${escapeHtml(t.code)}</span></div><div class="qr-box" id="qr-gallery-${t.id}"></div><div class="card-actions"><button class="btn btn-light" data-select-qr="${t.id}">Preview</button></div></article>`).join("")||'<div class="empty">Add tables first to generate QR codes.</div>';
 tables.forEach(t=>{const node=el(`qr-gallery-${t.id}`);if(node&&window.QRCode)new QRCode(node,{text:tableUrl(t),width:118,height:118,colorDark:"#171a20",colorLight:"#ffffff"});});
 el("qrTableGallery").querySelectorAll("[data-select-qr]").forEach(b=>b.onclick=()=>{el("qrTableSelect").value=b.dataset.selectQr;renderSelectedQr();});
 renderSelectedQr();
}
function selectedTable(){return tables.find(t=>t.id===el("qrTableSelect").value);}
function renderSelectedQr(){
 const t=selectedTable(),node=el("qrGeneratorPreview");node.innerHTML="";
 if(!t){node.innerHTML='<span class="muted">Choose a table to preview its QR code.</span>';el("qrLinkInput").value="";el("qrPreviewTable").textContent="HaniTech POS";return;}
 const style=document.querySelector("[data-qr-style].active")?.dataset.qrStyle||"classic";
 const dark=style==="gold"?"#b58a00":"#171a20";
 node.className=`qr-box qr-style-${style}`;
 if(window.QRCode)new QRCode(node,{text:tableUrl(t),width:210,height:210,colorDark:dark,colorLight:"#ffffff"});
 el("qrLinkInput").value=tableUrl(t);el("qrPreviewTable").textContent=`Table ${t.code}`;
}
function qrImageData(){
 const node=el("qrGeneratorPreview"),canvas=node.querySelector("canvas"),img=node.querySelector("img");
 if(canvas)return canvas.toDataURL("image/png");if(img)return img.src;return null;
}
function downloadSelectedQr(){
 const t=selectedTable(),data=qrImageData();if(!t||!data)return toast("Select a table first.");
 const a=document.createElement("a");a.href=data;a.download=`HaniTech-${t.code}-QR.png`;a.click();
}
function printSelectedQr(){
 const t=selectedTable(),data=qrImageData();if(!t||!data)return toast("Select a table first.");
 const w=window.open("","_blank");if(!w)return toast("Allow pop-ups to print the QR code.");
 w.document.write(`<html><head><title>${escapeHtml(t.code)} QR</title></head><body style="font-family:Arial;text-align:center;padding:35px"><h1>HaniTech POS</h1><h2>Table ${escapeHtml(t.code)}</h2><img style="width:260px;height:260px" src="${data}"><p>Scan to Order</p><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();
}

export const getTables=()=>tables;
