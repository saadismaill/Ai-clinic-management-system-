// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// TODO: Replace with the user's actual Firebase configuration
 const firebaseConfig = {
    apiKey: "AIzaSyCv4oT7cxkpEMJHadmHzeB24BED2XjbxIE",
    authDomain: "ai-clinic-management-system.firebaseapp.com",
    projectId: "ai-clinic-management-system",
    storageBucket: "ai-clinic-management-system.firebasestorage.app",
    messagingSenderId: "914505737095",
    appId: "1:914505737095:web:f52717e2ea80da13262922"
  };

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { auth, db };
