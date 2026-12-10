// Run once from a trusted computer after installing firebase-admin.
// 1) Download a service-account JSON from Firebase Console (never publish it).
// 2) Set GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json
// 3) node scripts/set-admin-claim.js admin@example.com
const {initializeApp,applicationDefault}=require("firebase-admin/app");
const {getAuth}=require("firebase-admin/auth");
initializeApp({credential:applicationDefault()});
(async()=>{const email=process.argv[2];if(!email)throw new Error("Usage: node scripts/set-admin-claim.js admin@example.com");const user=await getAuth().getUserByEmail(email);await getAuth().setCustomUserClaims(user.uid,{role:"admin"});console.log(`Admin role assigned to ${email}. Sign out and sign in again.`);process.exit(0);})().catch(e=>{console.error(e);process.exit(1);});