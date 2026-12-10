// HANITECH POS & Business Tracker - Firebase Configuration & Seed Data
export const firebaseConfig = {
  apiKey: "AIzaSyDvMyioI5mPHMYFKegyK_cmhJCWUANvRTE",
  authDomain: "hanitech-pos-system.firebaseapp.com",
  projectId: "hanitech-pos-system",
  storageBucket: "hanitech-pos-system.firebasestorage.app",
  messagingSenderId: "55402060190",
  appId: "1:55402060190:web:997be7471c6cfdbbd2de8f"
};

export const DEFAULT_MENU = [
  { id: "m-101", name: "በያይነት (Beyaynet)", category: "ምግብ", price: 220, available: true },
  { id: "m-102", name: "ጥብስ (ስጋ)", category: "ምግብ", price: 350, available: true },
  { id: "m-103", name: "ክትፎ (ልዩ)", category: "ምግብ", price: 420, available: true },
  { id: "m-104", name: "ሽሮ ወጥ", category: "ምግብ", price: 160, available: true },
  { id: "m-201", name: "ማኪያቶ / ቡና", category: "መጠጥ", price: 65, available: true },
  { id: "m-202", name: "ስፕሪስ / ጭማቂ", category: "መጠጥ", price: 110, available: true },
  { id: "m-203", name: "ለስላሳ / ውሃ", category: "መጠጥ", price: 50, available: true }
];

export const DEFAULT_TABLES = [
  "T-01", "T-02", "T-03", "T-04", "T-05", "T-06", "T-07", "T-08"
];

export const DEFAULT_STAFF = [
  { id: "w-01", name: "አበበ ከበደ", role: "waiter", pin: "1111", baseSalary: 6500, advanceTaken: 1000, bonus: 0, paidMonth: "", active: true },
  { id: "w-02", name: "ሰላም ታደሰ", role: "waiter", pin: "2222", baseSalary: 6500, advanceTaken: 500, bonus: 0, paidMonth: "", active: true },
  { id: "c-01", name: "ዳዊት መኮንን", role: "kitchen", pin: "3333", baseSalary: 9000, advanceTaken: 0, bonus: 0, paidMonth: "", active: true },
  { id: "a-01", name: "ማኔጀር / አድሚን", role: "admin", pin: "0000", baseSalary: 14000, advanceTaken: 0, bonus: 0, paidMonth: "", active: true }
];
