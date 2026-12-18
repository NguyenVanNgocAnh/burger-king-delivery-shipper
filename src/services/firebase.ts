import { FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  Firestore,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
} from "firebase/firestore";

const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY || "").trim();

export const firebaseConfig = {
  apiKey,
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "").trim() ||
    "ngocanh-7e564.firebaseapp.com",
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID || "").trim() ||
    "ngocanh-7e564",
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "").trim() ||
    "ngocanh-7e564.firebasestorage.app",
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "").trim() ||
    "718031496578",
  appId:
    (import.meta.env.VITE_FIREBASE_APP_ID || "").trim() ||
    "1:718031496578:web:39f05a756a86807d281b9b",
  measurementId:
    (import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "").trim() ||
    "G-Z4PL987H4S",
};

export const isFirebaseConfigured = Boolean(
  apiKey && apiKey !== "PASTE_YOUR_FIREBASE_API_KEY_HERE"
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let googleProvider: GoogleAuthProvider | null = null;
let firebaseInitError: string | null = null;

if (isFirebaseConfigured) {
  try {
    const alreadyInitialized = getApps().length > 0;
    app = alreadyInitialized ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();

    if (alreadyInitialized) {
      db = getFirestore(app);
    } else {
      try {
        // Memory-only cache avoids persisting customer PII (names, phones, addresses) to IndexedDB on shared devices.
        db = initializeFirestore(app, {
          localCache: memoryLocalCache(),
        });
      } catch {
        db = getFirestore(app);
      }
    }
  } catch (err) {
    firebaseInitError =
      err instanceof Error ? err.message : "Không thể khởi tạo Firebase SDK.";
  }
} else {
  firebaseInitError =
    "Thiếu VITE_FIREBASE_API_KEY trong biến môi trường để kết nối dự án Firebase ngocanh-7e564.";
}

export { app, auth, db, googleProvider, firebaseInitError };
