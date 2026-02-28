import { auth, db } from '../firebase-config.js';
import { createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

document.addEventListener('DOMContentLoaded', () => {
    const signupForm = document.getElementById('signupForm');
    const signupBtn = document.getElementById('signupBtn');
    const signupError = document.getElementById('signupError');

    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const fullName = document.getElementById('fullName').value.trim();
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            const role = document.getElementById('role').value;

            // Reset error
            signupError.style.display = 'none';
            signupBtn.classList.add('loading');
            signupBtn.disabled = true;

            try {
                // 1. Create User in Firebase Auth
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                const user = userCredential.user;

                // 2. Save user metadata and role to Firestore
                await setDoc(doc(db, 'users', user.uid), {
                    uid: user.uid,
                    fullName: fullName,
                    email: email,
                    role: role,
                    createdAt: serverTimestamp()
                });

                // 3. Redirect based on role
                window.location.href = `/${role}-dashboard.html`;

            } catch (error) {
                console.error("Signup Error:", error);
                
                // Friendly error messages
                if (error.code === 'auth/email-already-in-use') {
                    signupError.textContent = "This email is already registered.";
                } else if (error.code === 'auth/weak-password') {
                    signupError.textContent = "Password should be at least 6 characters.";
                } else {
                    signupError.textContent = error.message;
                }
                
                signupError.style.display = 'block';
            } finally {
                signupBtn.classList.remove('loading');
                signupBtn.disabled = false;
            }
        });
    }
});
