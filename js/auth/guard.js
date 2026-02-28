import { auth, db } from '../firebase-config.js';
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// Global reference to the current user's data
window.currentUserData = null;

export function checkAuthGuard(expectedRole = null) {
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            // Not logged in -> redirect to login
            window.location.replace('/login.html');
            return;
        }

        try {
            // Fetch extra user details (role, name)
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (userDoc.exists()) {
                const userData = userDoc.data();
                window.currentUserData = userData;

                // Check authorization if a role is required for this page
                if (expectedRole && userData.role !== expectedRole) {
                    console.warn(`Unauthorized access. Expected ${expectedRole}, got ${userData.role}`);
                    // Redirect to their correct dashboard
                    window.location.replace(`/${userData.role}-dashboard.html`);
                    return;
                }

                // Update UI elements if present
                updateTopbar(userData);
            } else {
                console.error("No user documentation found!");
                await signOut(auth);
                window.location.replace('/login.html');
            }
        } catch (error) {
            console.error("Error fetching user session:", error);
        }
    });

    // Handle logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                await signOut(auth);
                window.location.replace('/login.html');
            } catch (error) {
                console.error("Logout Error:", error);
            }
        });
    }
}

function updateTopbar(userData) {
    const topbarName = document.getElementById('topbarName');
    if (topbarName) {
        topbarName.textContent = userData.fullName || "User";
    }
}
