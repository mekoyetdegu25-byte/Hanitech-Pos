import { signInWithEmailAndPassword, signOut, onAuthStateChanged, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js";
import { auth, functions, db } from "./firebase.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// Admin and email-based users are resolved from users/{Firebase Auth UID}.
// PIN staff continue to use their server-issued custom-token claims.
async function resolveSession(user) {
  if (!user) return null;
  const token = await user.getIdTokenResult();
  if (token.claims.staffId) {
    return {
      uid: user.uid,
      role: token.claims.role,
      staffId: token.claims.staffId,
      name: token.claims.name || token.claims.staffId,
      email: user.email || null
    };
  }

  const snap = await getDoc(doc(db, "users", user.uid));

console.log("ADMIN PROFILE CHECK:", {
  uid: user.uid,
  projectId: db.app.options.projectId,
  documentExists: snap.exists(),
  active: snap.exists() ? snap.data().active : "NO DOCUMENT",
  role: snap.exists() ? snap.data().role : "NO DOCUMENT"
});
  if (!snap.exists()) throw new Error("User profile was not found in Firestore.");
  const profile = snap.data();
  if (profile.active !== true) throw new Error("This account is inactive. Contact the administrator.");
  if (!profile.role) throw new Error("User role is missing in Firestore.");
  if (profile.email && profile.email.toLowerCase() !== (user.email || "").toLowerCase()) {
    throw new Error("The Firestore email does not match the signed-in account.");
  }
  return {
    uid: user.uid,
    role: String(profile.role).toLowerCase(),
    name: profile.name || user.email || "User",
    email: profile.email || user.email || null
  };
}

export async function adminLogin(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  try {
    const session = await resolveSession(credential.user);
    if (session.role !== "admin") throw new Error("This account does not have admin permission.");
    return session;
  } catch (error) {
    await signOut(auth);
    throw error;
  }
}

export async function pinLogin(staffId, pin, expectedRole) {
  const call = httpsCallable(functions, "loginStaff");
  const result = await call({ staffId, pin, expectedRole });
  const { customToken, staff } = result.data;
  await signInWithCustomToken(auth, customToken);
  return { uid: auth.currentUser.uid, role: staff.role, staffId: staff.staffId, name: staff.name };
}

export async function currentSession() {
  return auth.currentUser ? resolveSession(auth.currentUser) : null;
}

export async function logout() { await signOut(auth); }

export function watchAuth(callback) {
  return onAuthStateChanged(auth, async user => {
    if (!user) { callback(null); return; }
    try { callback(await resolveSession(user)); }
    catch (error) {
      console.error("Authentication profile error:", error);
      await signOut(auth);
      callback(null);
    }
  });
}
