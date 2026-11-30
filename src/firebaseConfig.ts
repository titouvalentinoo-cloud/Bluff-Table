import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyA2Vr4CYAL9y0zlIKlPo7Tnyt5epx3JyrQ",
  authDomain: "abderrahmane-bd.firebaseapp.com",
  databaseURL: "https://abderrahmane-bd-default-rtdb.firebaseio.com",
  projectId: "abderrahmane-bd",
  storageBucket: "abderrahmane-bd.firebasestorage.app",
  messagingSenderId: "601403524823",
  appId: "1:601403524823:web:faf8004848f5f47ad6d292"
};

export const isFirebaseConfigured =
  !firebaseConfig.apiKey.includes("PASTE_YOUR") &&
  !firebaseConfig.messagingSenderId.includes("PASTE_YOUR") &&
  !firebaseConfig.appId.includes("PASTE_YOUR");

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);
