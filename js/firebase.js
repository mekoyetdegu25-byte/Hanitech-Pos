import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js";

// Firebase web configuration. This config is public by design; protect data with Auth and Firestore Rules.
export const firebaseConfig = {
  apiKey: "AIzaSyDvMyioI5mPHMYFKegyK_cmhJCWUANvRTE",
  authDomain: "hanitech-pos-system.firebaseapp.com",
  projectId: "hanitech-pos-system",
  storageBucket: "hanitech-pos-system.firebasestorage.app",
  messagingSenderId: "55402060190",
  appId: "1:55402060190:web:997be7471c6cfdbbd2de8f"
};
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
export const functions = getFunctions(app, "us-central1");
