import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js";
import { auth, functions, db } from "./firebase.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

export async function adminLogin(email,password){const cred=await signInWithEmailAndPassword(auth,email,password);const token=await cred.user.getIdTokenResult(true);if(token.claims.role!=="admin"){await signOut(auth);throw new Error("This account is not configured as an admin. Assign the admin custom claim first.");}return {uid:cred.user.uid,role:"admin",name:cred.user.email,email:cred.user.email};}
export async function pinLogin(staffId,pin,expectedRole){const call=httpsCallable(functions,"loginStaff");const result=await call({staffId,pin,expectedRole});const {customToken,staff}=result.data;const {signInWithCustomToken}=await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js");await signInWithCustomToken(auth,customToken);return {uid:auth.currentUser.uid,role:staff.role,staffId:staff.staffId,name:staff.name};}
export async function currentSession(){if(!auth.currentUser)return null;const token=await auth.currentUser.getIdTokenResult();return {uid:auth.currentUser.uid,role:token.claims.role||"unknown",staffId:token.claims.staffId||null,name:auth.currentUser.email||token.claims.staffId||"Staff"};}
export async function logout(){await signOut(auth);}
export function watchAuth(callback){return onAuthStateChanged(auth,async user=>{if(!user){callback(null);return;}try{const token=await user.getIdTokenResult();callback({uid:user.uid,role:token.claims.role||"unknown",staffId:token.claims.staffId||null,name:user.email||token.claims.staffId||"Staff"});}catch{callback(null);}});}
