import { checkAuthGuard } from '../auth/guard.js';
import { auth, db } from '../firebase-config.js';
import { createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { collection, query, where, getDocs, onSnapshot, setDoc, doc, updateDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

document.addEventListener('DOMContentLoaded', () => {
    // 1. Secure Route - Admin Only
    checkAuthGuard('admin');

    // 2. Initialize Chart.js & Load Chart Data
    initChart();

    // 3. Load Staff Data
    loadStaff();

    // 4. Load Patients Data (View Only)
    loadPatients();

    // 5. Staff Creation Modal Logic
    setupStaffModal();

    // 6. Edit Staff Modal Logic
    setupEditStaffModal();
});

let appointmentsChartInstance = null;

function initChart() {
    const ctx = document.getElementById('appointmentsChart');
    if (!ctx) return;

    // Initialize with empty data
    appointmentsChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
            datasets: [{
                label: 'Appointments',
                data: Array(12).fill(0),
                fill: true,
                borderColor: '#84cc16',
                backgroundColor: 'rgba(132, 204, 22, 0.2)',
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { borderDash: [5, 5] }, ticks: { stepSize: 1 } },
                x: { grid: { display: false } }
            }
        }
    });

    // Fetch Real Data
    loadChartData();
}

function loadChartData() {
    const q = query(collection(db, 'appointments'));
    onSnapshot(q, (snapshot) => {
        // Initialize an array of 12 zeros for each month
        const monthlyCounts = Array(12).fill(0);

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data.date) {
                // Parse the YYYY-MM-DD string
                const dateObj = new Date(data.date);
                if (!isNaN(dateObj.getTime())) {
                    const monthIndex = dateObj.getMonth(); // 0 is Jan, 11 is Dec
                    monthlyCounts[monthIndex]++;
                }
            }
        });

        // Update Chart
        if (appointmentsChartInstance) {
            appointmentsChartInstance.data.datasets[0].data = monthlyCounts;
            appointmentsChartInstance.update();
        }
    }, (error) => console.error("Error loading chart data:", error));
}

function loadStaff() {
    const staffTableBody = document.getElementById('staffTableBody');
    if (!staffTableBody) return;

    // Real-time listener for users who are doctors or receptionists
    const q = query(collection(db, 'users'), where('role', 'in', ['doctor', 'receptionist']));
    
    onSnapshot(q, (snapshot) => {
        staffTableBody.innerHTML = ''; // Clear loading/old data
        if (snapshot.empty) {
            staffTableBody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No staff found.</td></tr>';
            return;
        }

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${data.fullName}</td>
                <td>${data.email}</td>
                <td><span class="badge badge-role" style="text-transform: capitalize;">${data.role}</span></td>
                <td>Active</td>
                <td>
                    <button class="btn btn-outline edit-staff-btn" data-id="${docSnap.id}" data-name="${data.fullName}" data-email="${data.email}" data-role="${data.role}" style="padding: 0.4rem 0.6rem; font-size: 0.8rem;"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn btn-danger delete-staff-btn" data-id="${docSnap.id}" style="padding: 0.4rem 0.6rem; font-size: 0.8rem;"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            staffTableBody.appendChild(tr);
        });

        // Add event listeners for edit and delete buttons
        document.querySelectorAll('.edit-staff-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const button = e.currentTarget;
                openEditStaffModal(button.dataset.id, button.dataset.name, button.dataset.email, button.dataset.role);
            });
        });

        document.querySelectorAll('.delete-staff-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                if(confirm("Are you sure you want to delete this staff member? This deletes their profile record (Auth user must be deleted from console in this prototype).")) {
                    const id = e.currentTarget.dataset.id;
                    try {
                        await deleteDoc(doc(db, 'users', id));
                        alert('Staff member deleted.');
                    } catch(err) {
                        console.error('Delete error:', err);
                        alert('Error deleting staff member.');
                    }
                }
            });
        });

    }, (error) => {
        console.error("Error loading staff:", error);
        staffTableBody.innerHTML = '<tr><td colspan="5" class="text-center text-danger">Failed to load staff list.</td></tr>';
    });
}

function loadPatients() {
    const patientsTableBody = document.getElementById('adminPatientsTableBody');
    if (!patientsTableBody) return;

    // Fetch all patients for Admin view
    const q = query(collection(db, 'users'), where('role', '==', 'patient'));
    
    onSnapshot(q, (snapshot) => {
        patientsTableBody.innerHTML = '';
        if (snapshot.empty) {
            patientsTableBody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No patients registered.</td></tr>';
            return;
        }

        snapshot.forEach((doc) => {
            const data = doc.data();
            const tr = document.createElement('tr');
            // Safely handle timestamp, or provide fallback
            const regDate = data.createdAt ? new Date(data.createdAt.toDate()).toLocaleDateString() : 'N/A';
            
            tr.innerHTML = `
                <td>${data.fullName}</td>
                <td>${data.email}</td>
                <td><span class="badge badge-role" style="text-transform: capitalize;">${data.role}</span></td>
                <td>${regDate}</td>
            `;
            patientsTableBody.appendChild(tr);
        });
    }, (error) => {
        console.error("Error loading patients:", error);
        patientsTableBody.innerHTML = '<tr><td colspan="4" class="text-center text-danger">Failed to load patients list.</td></tr>';
    });
}

function setupStaffModal() {
    const staffModal = document.getElementById('staffModal');
    const addStaffBtn = document.getElementById('addStaffBtn');
    const closeStaffModal = document.getElementById('closeStaffModal');
    const cancelStaffBtn = document.getElementById('cancelStaffBtn');
    const staffForm = document.getElementById('staffForm');

    if (addStaffBtn) addStaffBtn.addEventListener('click', () => staffModal.classList.add('show'));
    if (closeStaffModal) closeStaffModal.addEventListener('click', () => staffModal.classList.remove('show'));
    if (cancelStaffBtn) cancelStaffBtn.addEventListener('click', () => staffModal.classList.remove('show'));

    if (staffForm) {
        staffForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fullName = document.getElementById('staffName').value.trim();
            const email = document.getElementById('staffEmail').value.trim();
            const password = document.getElementById('staffPassword').value;
            const role = document.getElementById('staffRole').value;

            try {
                // WARNING: In a real environment, using Firebase Client SDK to create a user logs the Admin out.
                // To keep the Admin logged in, you should use a Firebase Cloud Function or Firebase Admin SDK.
                // For this frontend prototype, this will log the current user (admin) out and swap to the new staff.
                
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                
                await setDoc(doc(db, 'users', userCredential.user.uid), {
                    uid: userCredential.user.uid,
                    fullName: fullName,
                    email: email,
                    role: role,
                    createdAt: serverTimestamp()
                });
                
                alert(`Staff (${role}) Registered Successfully!`);
                staffModal.classList.remove('show');
                staffForm.reset();
                
            } catch (err) {
                console.error("Staff Creation Error:", err);
                alert("Failed to create staff: " + err.message);
            }
        });
    }
}

function openEditStaffModal(id, name, email, role) {
    document.getElementById('editStaffId').value = id;
    document.getElementById('editStaffName').value = name;
    document.getElementById('editStaffEmail').value = email;
    document.getElementById('editStaffRole').value = role;

    document.getElementById('editStaffModal').classList.add('show');
}

function setupEditStaffModal() {
    const editModal = document.getElementById('editStaffModal');
    const closeBtn = document.getElementById('closeEditStaffModal');
    const cancelBtn = document.getElementById('cancelEditStaffBtn');
    const editForm = document.getElementById('editStaffForm');

    if (closeBtn) closeBtn.addEventListener('click', () => editModal.classList.remove('show'));
    if (cancelBtn) cancelBtn.addEventListener('click', () => editModal.classList.remove('show'));

    if (editForm) {
        editForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('editStaffId').value;
            const newName = document.getElementById('editStaffName').value.trim();
            const newRole = document.getElementById('editStaffRole').value;

            try {
                const userRef = doc(db, 'users', id);
                await updateDoc(userRef, {
                    fullName: newName,
                    role: newRole
                });
                
                alert('Staff updated successfully!');
                editModal.classList.remove('show');
            } catch (err) {
                console.error("Update Error:", err);
                alert("Failed to update staff: " + err.message);
            }
        });
    }
}
