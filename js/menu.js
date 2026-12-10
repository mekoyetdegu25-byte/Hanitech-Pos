import {add,update,remove,listen} from "./data.js";
import {escapeHtml,money,el,toast} from "./utils.js";

let items=[], categories=[], editingId=null, selectedImage="";
const fallbackImages={
  drink:"https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=640&q=80",
  dessert:"https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=640&q=80",
  burger:"https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=640&q=80",
  pizza:"https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=640&q=80",
  food:"https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=640&q=80"
};
const byId=id=>document.getElementById(id);
const categoryNames=()=>[...new Set([...categories.map(x=>x.name),...items.map(x=>x.category).filter(Boolean)])].sort((a,b)=>a.localeCompare(b));

export function initMenu(){
  listen("menuItems",data=>{items=data;render();});
  listen("menuCategories",data=>{categories=data;renderCategories();render();});
  el("menuForm").addEventListener("submit",saveItem);
  el("categoryForm").addEventListener("submit",saveCategory);
  el("menuSearch").addEventListener("input",render);
  el("menuFilterCategory").addEventListener("change",render);
  el("menuFilterStatus").addEventListener("change",render);
  el("menuCancelEdit").onclick=resetForm;
  el("menuImageUrl").addEventListener("input",()=>{selectedImage=el("menuImageUrl").value.trim();showPreview(selectedImage);});
  el("menuImageFile").addEventListener("change",handleImage);
  renderCategories();
}
async function handleImage(e){
  const file=e.target.files?.[0]; if(!file)return;
  if(!file.type.startsWith("image/")){toast("Please choose an image file.");e.target.value="";return;}
  try{
    const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
    const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=data;});
    const scale=Math.min(1,900/Math.max(img.width,img.height));const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
    selectedImage=canvas.toDataURL("image/jpeg",.72);
    if(selectedImage.length>850000){selectedImage=canvas.toDataURL("image/jpeg",.55);}
    if(selectedImage.length>950000){throw new Error("Image is too large. Please choose a smaller photo.");}
    el("menuImageUrl").value="";showPreview(selectedImage);
  }catch(err){toast(err.message||"Could not read image.");}
}
function showPreview(src){el("menuImagePreview").innerHTML=src?`<img src="${escapeHtml(src)}" alt="Food preview">`:"<span>Photo preview</span>";}
function imageFor(item){
  if(item.imageUrl||item.imageData)return item.imageUrl||item.imageData;
  const c=String(item.category||"").toLowerCase(),n=String(item.name||"").toLowerCase();
  if(/drink|juice|coffee|beverage/.test(c))return fallbackImages.drink;
  if(/dessert|cake|sweet/.test(c))return fallbackImages.dessert;
  if(/burger|sandwich/.test(n))return fallbackImages.burger;
  if(/pizza/.test(n))return fallbackImages.pizza;
  return fallbackImages.food;
}
async function saveItem(e){
  e.preventDefault();
  const name=el("menuName").value.trim(),category=el("menuCategory").value,price=Number(el("menuPrice").value);
  if(!name||!category||!Number.isFinite(price)||price<=0){toast("Enter a name, category and valid price.");return;}
  const imageUrl=el("menuImageUrl").value.trim();
  const parseOptions=(value)=>value.split("\n").map(line=>line.trim()).filter(Boolean).map(line=>{const parts=line.split(":");const optionName=parts.slice(0,-1).join(":").trim();const optionPrice=Number(parts.at(-1));if(!optionName||!Number.isFinite(optionPrice)||optionPrice<0)throw new Error(`Invalid option line: ${line}. Use Name:Price.`);return {name:optionName,price:optionPrice};});
  let varieties,addons;try{varieties=parseOptions(el("menuVarieties").value);addons=parseOptions(el("menuAddons").value);}catch(err){toast(err.message);return;}
  const payload={name,category,price,varieties,addons,active:true,available:el("menuAvailable").checked,imageUrl:imageUrl||"",imageData:imageUrl?"":selectedImage};
  try{
    if(editingId){delete payload.active;await update("menuItems",editingId,payload);toast("Menu item updated.");}
    else {await add("menuItems",payload);toast("Menu item added.");}
    resetForm();
  }catch(err){toast(err.message||"Could not save menu item.");}
}
async function saveCategory(e){
  e.preventDefault();const name=el("categoryName").value.trim();
  if(!name)return;
  if(categoryNames().some(x=>x.toLowerCase()===name.toLowerCase())){toast("This category already exists.");return;}
  try{await add("menuCategories",{name});el("categoryName").value="";toast("Category added.");}
  catch(err){toast(err.message);}
}
function renderCategories(){
  const names=categoryNames();
  if(el("menuCategory"))el("menuCategory").innerHTML='<option value="">Select category</option>'+names.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  if(el("menuFilterCategory")){const current=el("menuFilterCategory").value||"All";el("menuFilterCategory").innerHTML='<option value="All">All categories</option>'+names.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");el("menuFilterCategory").value=names.includes(current)?current:"All";}
  if(el("categoryList"))el("categoryList").innerHTML=names.map(name=>{const doc=categories.find(c=>c.name===name);const count=items.filter(i=>i.category===name).length;return `<div class="category-chip"><span>${escapeHtml(name)} <small>${count}</small></span>${doc?`<button type="button" data-rename-category="${doc.id}" aria-label="Rename ${escapeHtml(name)}">✎</button><button type="button" data-delete-category="${doc.id}" aria-label="Delete ${escapeHtml(name)}">×</button>`:`<button type="button" data-register-category="${escapeHtml(name)}">Manage</button>`}</div>`;}).join("")||'<span class="muted">No categories yet.</span>';
  el("categoryList").querySelectorAll("[data-register-category]").forEach(b=>b.onclick=async()=>{try{await add("menuCategories",{name:b.dataset.registerCategory});toast("Category is now managed.");}catch(err){toast(err.message);}});
  el("categoryList").querySelectorAll("[data-rename-category]").forEach(b=>b.onclick=async()=>{const doc=categories.find(c=>c.id===b.dataset.renameCategory);const next=prompt("Rename category:",doc?.name||"");if(!next?.trim())return;const name=next.trim();if(categoryNames().some(x=>x.toLowerCase()===name.toLowerCase()&&x!==doc.name)){toast("This category already exists.");return;}try{await update("menuCategories",doc.id,{name});await Promise.all(items.filter(i=>i.category===doc.name).map(i=>update("menuItems",i.id,{category:name})));toast("Category renamed.");}catch(err){toast(err.message);}});
  el("categoryList").querySelectorAll("[data-delete-category]").forEach(b=>b.onclick=async()=>{const doc=categories.find(c=>c.id===b.dataset.deleteCategory);if(items.some(i=>i.category===doc.name)){toast("Move or rename its menu items before deleting this category.");return;}if(confirm(`Delete category "${doc.name}"?`))try{await remove("menuCategories",doc.id);toast("Category deleted.");}catch(err){toast(err.message);}});
}
function render(){
  const search=(el("menuSearch")?.value||"").toLowerCase().trim(),cat=el("menuFilterCategory")?.value||"All",status=el("menuFilterStatus")?.value||"all";
  const filtered=items.filter(x=>(!search||`${x.name} ${x.category}`.toLowerCase().includes(search))&&(cat==="All"||x.category===cat)&&(status==="all"||(status==="available"&&x.available!==false&&x.active!==false)||(status==="unavailable"&&x.available===false)||(status==="disabled"&&x.active===false)));
  el("menuItemCount").textContent=`${items.length} items`;
  el("menuGrid").innerHTML=filtered.map(x=>`<article class="data-card menu-item-card"><img class="menu-photo" src="${escapeHtml(imageFor(x))}" alt="${escapeHtml(x.name)}" loading="lazy"><div class="menu-card-body"><div class="menu-status-row"><span class="tag ${x.active===false?"orange":"green"}">${x.active===false?"Disabled":x.available===false?"Out of stock":"Available"}</span><span class="menu-price">${money(x.price)}</span></div><h3>${escapeHtml(x.name)}</h3><p>${escapeHtml(x.category||"Uncategorized")}</p>${(x.varieties||[]).length?`<small>Varieties: ${(x.varieties||[]).map(v=>`${escapeHtml(v.name)} (${money(v.price)})`).join(", ")}</small>`:""}${(x.addons||[]).length?`<small>Add-ons: ${(x.addons||[]).map(a=>`${escapeHtml(a.name)} (+${money(a.price)})`).join(", ")}</small>`:""}<div class="card-actions"><button class="btn btn-light" data-edit-menu="${x.id}">Edit</button><button class="btn btn-light" data-availability="${x.id}">${x.available===false?"Mark available":"Out of stock"}</button><button class="btn btn-ghost" data-toggle-menu="${x.id}">${x.active===false?"Enable":"Disable"}</button><button class="btn btn-danger" data-delete-menu="${x.id}">Delete</button></div></div></article>`).join("")||'<div class="empty">No menu items match your search.</div>';
  el("menuGrid").querySelectorAll("[data-edit-menu]").forEach(b=>b.onclick=()=>editItem(b.dataset.editMenu));
  el("menuGrid").querySelectorAll("[data-availability]").forEach(b=>b.onclick=async()=>{const x=items.find(i=>i.id===b.dataset.availability);try{await update("menuItems",x.id,{available:x.available===false});}catch(err){toast(err.message);}});
  el("menuGrid").querySelectorAll("[data-toggle-menu]").forEach(b=>b.onclick=async()=>{const x=items.find(i=>i.id===b.dataset.toggleMenu);try{await update("menuItems",x.id,{active:x.active===false});}catch(err){toast(err.message);}});
  el("menuGrid").querySelectorAll("[data-delete-menu]").forEach(b=>b.onclick=async()=>{if(confirm("Permanently delete this menu item?"))try{await remove("menuItems",b.dataset.deleteMenu);toast("Menu item deleted.");}catch(err){toast(err.message);}});
}
function editItem(id){
  const x=items.find(i=>i.id===id);if(!x)return;editingId=id;selectedImage=x.imageData||x.imageUrl||"";
  el("menuName").value=x.name||"";renderCategories();el("menuCategory").value=x.category||"";el("menuPrice").value=x.price||"";
  el("menuAvailable").checked=x.available!==false;el("menuImageUrl").value=x.imageUrl||"";el("menuImageFile").value="";
  el("menuVarieties").value=(x.varieties||[]).map(v=>`${v.name}:${v.price}`).join("\n");el("menuAddons").value=(x.addons||[]).map(a=>`${a.name}:${a.price}`).join("\n");
  showPreview(selectedImage||imageFor(x));el("menuFormTitle").textContent="Edit menu item";el("menuSubmitBtn").textContent="Save changes";el("menuCancelEdit").classList.remove("hidden");
  el("menuForm").scrollIntoView({behavior:"smooth",block:"center"});
}
function resetForm(){
  editingId=null;selectedImage="";el("menuForm").reset();el("menuAvailable").checked=true;showPreview("");
  el("menuFormTitle").textContent="Add menu item";el("menuSubmitBtn").textContent="＋ Add menu item";el("menuCancelEdit").classList.add("hidden");
}
export const getMenu=()=>items.filter(x=>x.active!==false&&x.available!==false);
