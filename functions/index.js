const {onCall,HttpsError}=require("firebase-functions/v2/https");
const {initializeApp}=require("firebase-admin/app");
const {getFirestore,FieldValue}=require("firebase-admin/firestore");
const {getAuth}=require("firebase-admin/auth");
const crypto=require("node:crypto");
initializeApp();
const db=getFirestore();
const hashPin=(pin,salt)=>crypto.scryptSync(String(pin),salt,64).toString("hex");
async function requireAdmin(req){
  if(!req.auth) throw new HttpsError("unauthenticated","Sign in required.");
  // Admin authority comes from users/{Firebase Auth UID}, not a custom claim.
  const profile=await db.collection("users").doc(req.auth.uid).get();
  if(!profile.exists || profile.data().active!==true || profile.data().role!=="admin")
    throw new HttpsError("permission-denied","Active admin access required.");
}
exports.createStaff=onCall({cors:["https://mekoyetdegu25-byte.github.io"]},async req=>{
  await requireAdmin(req);
  const {name,role,staffId,pin,baseSalary}=req.data||{};
  if(!name||!staffId||!["waiter","cashier","kitchen"].includes(role)||!/^\d{4}$/.test(String(pin)))throw new HttpsError("invalid-argument","Provide name, valid role, unique staff ID and a 4-digit PIN.");
  const id=String(staffId).trim().toUpperCase();
  const existing=await db.collection("staff").where("staffId","==",id).limit(1).get();
  if(!existing.empty)throw new HttpsError("already-exists","Staff ID already exists.");
  const salt=crypto.randomBytes(16).toString("hex");
  const doc=await db.collection("staff").add({name:String(name).trim(),role,staffId:id,baseSalary:Number(baseSalary)||0,advanceTaken:0,paidMonths:[],active:true,createdAt:FieldValue.serverTimestamp()});
  await db.collection("staffPrivate").doc(doc.id).set({pinSalt:salt,pinHash:hashPin(pin,salt),createdAt:FieldValue.serverTimestamp()});
  return {id:doc.id,staffId:id};
});
exports.loginStaff=onCall({maxInstances:10,cors:["https://mekoyetdegu25-byte.github.io"]},async req=>{
  const {staffId,pin,expectedRole}=req.data||{};
  if(!staffId||!/^\d{4}$/.test(String(pin)))throw new HttpsError("invalid-argument","Enter staff ID and a 4-digit PIN.");
  const id=String(staffId).trim().toUpperCase();
  const snap=await db.collection("staff").where("staffId","==",id).where("active","==",true).limit(1).get();
  if(snap.empty)throw new HttpsError("unauthenticated","Invalid staff ID or PIN.");
  const staffDoc=snap.docs[0],s=staffDoc.data();
  const privateSnap=await db.collection("staffPrivate").doc(staffDoc.id).get();
  if(!privateSnap.exists)throw new HttpsError("unauthenticated","Invalid staff ID or PIN.");
  const secret=privateSnap.data();
  const actual=Buffer.from(hashPin(pin,secret.pinSalt),"hex"),expected=Buffer.from(secret.pinHash,"hex");
  if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))throw new HttpsError("unauthenticated","Invalid staff ID or PIN.");
  if(expectedRole==="staff"&&!["waiter","cashier"].includes(s.role))throw new HttpsError("permission-denied","This login is not available for this role.");
  if(expectedRole==="kitchen"&&s.role!=="kitchen")throw new HttpsError("permission-denied","This login is not available for this role.");
  const uid=`staff_${staffDoc.id}`;
  try{await getAuth().getUser(uid);}catch{await getAuth().createUser({uid,displayName:s.name,disabled:false});}
  const customToken=await getAuth().createCustomToken(uid,{role:s.role,staffId:staffDoc.id});
  return {customToken,staff:{staffId:s.staffId,name:s.name,role:s.role}};
});