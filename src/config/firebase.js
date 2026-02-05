import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';

const firebaseConfig = {
  apiKey: "AIzaSyB-U4riyXXwRLJv1UyyxEMuIFBmxKdzHic",
  authDomain: "logistics-marketplace-a9f5c.firebaseapp.com",
  projectId: "logistics-marketplace-a9f5c",
  storageBucket: "logistics-marketplace-a9f5c.firebasestorage.app",
  messagingSenderId: "669543793652",
  appId: "1:669543793652:web:a3e69608dd850104be6fa1",
  measurementId: "G-P4XP6HVPY5"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);

// Connect to Functions emulator in development
if (import.meta.env.DEV || window.location.hostname === 'localhost') {
  try {
    connectFunctionsEmulator(functions, 'localhost', 5001);
    console.log('Connected to Functions emulator');
  } catch (error) {
    console.log('Functions emulator connection failed:', error);
  }
}

export default app;