export const money = n => `${new Intl.NumberFormat("en-ET",{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n)||0)} ብር`;
export const today = () => new Date().toISOString().slice(0,10);
export const monthNow = () => today().slice(0,7);
export const el = id => document.getElementById(id);
export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function toast(message){const node=el("toast");node.textContent=message;node.classList.add("show");setTimeout(()=>node.classList.remove("show"),2600);}
export function dateInPeriod(date,period,anchor){if(!date)return false;const d=String(date).slice(0,10);if(period==="year")return d.slice(0,4)===anchor.slice(0,4);if(period==="month")return d.slice(0,7)===anchor.slice(0,7);return d===anchor.slice(0,10);}
export function makeId(prefix="id"){return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;}
export function requireRole(user,roles){if(!user||!roles.includes(user.role))throw new Error("You do not have permission for this action.");}
