import { checkAuthGuard } from '../auth/guard.js';
import { auth, db } from '../firebase-config.js';
import { createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { collection, addDoc, query, onSnapshot, getDocs, where, serverTimestamp, setDoc, doc, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

document.addEventListener('DOMContentLoaded', () => {
    // 1. Secure Route - Receptionist Only
    checkAuthGuard('receptionist');

    // 2. DOM Elements
    const aptModal = document.getElementById('appointmentModal');
    const newAptBtn = document.getElementById('newAppointmentBtn');
    const closeAptBtn = document.getElementById('closeAptModal');
    const cancelAptBtn = document.getElementById('cancelAptBtn');
    const bookForm = document.getElementById('bookForm');

    // 3. Modal Toggles
    if (newAptBtn) newAptBtn.addEventListener('click', () => { aptModal.classList.add('show'); loadSelectOptions(); });
    if (closeAptBtn) closeAptBtn.addEventListener('click', () => aptModal.classList.remove('show'));
    if (cancelAptBtn) cancelAptBtn.addEventListener('click', () => aptModal.classList.remove('show'));

    // 4. Form Submit
    if (bookForm) {
        bookForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const patSelect = document.getElementById('patientSelect');
            const docSelect = document.getElementById('doctorSelect');
            
            const patientId = patSelect.value;
            const patientName = patSelect.options[patSelect.selectedIndex].text;
            
            const doctorId = docSelect.value;
            const doctorName = docSelect.options[docSelect.selectedIndex].text;
            
            const date = bookForm.querySelector('input[type="date"]').value;
            const time = bookForm.querySelector('input[type="time"]').value;

            try {
                // Determine doctorId mock
                await addDoc(collection(db, 'appointments'), {
                    patientName,
                    doctorName,
                    doctorId: doctorId,
                    patientId: patientId,
                    date,
                    time,
                    reason: 'General Consult',
                    status: 'Pending',
                    createdAt: serverTimestamp()
                });
                
                aptModal.classList.remove('show');
                bookForm.reset();
                alert("Appointment Booked Successfully!");
            } catch (err) {
                console.error("Booking Error:", err);
                alert("Failed to book appointment: " + err.message);
            }
        });
    }

    // 5. Load All Appointments
    loadAllAppointments();

    // 6. Patient Management Modals
    setupPatientModal();

    // 7. Edit Patient Modal Logic
    setupEditPatientModal();

    // 8. Load Patients
    loadPatients();
});
function setupPatientModal() {
    const patientModal = document.getElementById('patientModal');
    const newPatientBtn = document.getElementById('newPatientBtn');
    const closePatientBtn = document.getElementById('closePatientModal');
    const cancelPatientBtn = document.getElementById('cancelPatientBtn');
    const patientForm = document.getElementById('patientForm');

    if (newPatientBtn) newPatientBtn.addEventListener('click', () => patientModal.classList.add('show'));
    if (closePatientBtn) closePatientBtn.addEventListener('click', () => patientModal.classList.remove('show'));
    if (cancelPatientBtn) cancelPatientBtn.addEventListener('click', () => patientModal.classList.remove('show'));

    if (patientForm) {
        patientForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fullName = document.getElementById('patName').value.trim();
            const email = document.getElementById('patEmail').value.trim();
            const password = document.getElementById('patPassword').value;

            try {
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                
                await setDoc(doc(db, 'users', userCredential.user.uid), {
                    uid: userCredential.user.uid,
                    fullName: fullName,
                    email: email,
                    role: 'patient',
                    createdAt: serverTimestamp()
                });
                
                alert("Patient Registered successfully.");
                patientModal.classList.remove('show');
                patientForm.reset();
            } catch (err) {
                alert(err.message);
            }
        });
    }
}

async function loadSelectOptions() {
    const patSelect = document.getElementById('patientSelect');
    const docSelect = document.getElementById('doctorSelect');

    if (!patSelect || !docSelect) return;

    try {
        // Fetch Patients
        const patQuery = query(collection(db, 'users'), where('role', '==', 'patient'));
        const patSnap = await getDocs(patQuery);
        patSelect.innerHTML = '<option value="">-- Select Patient --</option>';
        patSnap.forEach(doc => {
            const data = doc.data();
            patSelect.innerHTML += `<option value="${doc.id}">${data.fullName}</option>`;
        });

        // Fetch Doctors
        const docQuery = query(collection(db, 'users'), where('role', '==', 'doctor'));
        const docSnap = await getDocs(docQuery);
        docSelect.innerHTML = '<option value="">-- Select Doctor --</option>';
        docSnap.forEach(doc => {
            const data = doc.data();
            docSelect.innerHTML += `<option value="${doc.id}">${data.fullName}</option>`;
        });

    } catch (err) {
        console.error("Error loading dropdown data:", err);
    }
}

function loadAllAppointments() {
    const tableBody = document.getElementById('appointmentList');
    if (!tableBody) return;

    const q = query(collection(db, 'appointments'));
    onSnapshot(q, (snapshot) => {
        tableBody.innerHTML = '';
        if (snapshot.empty) {
            tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No appointments booked.</td></tr>';
            return;
        }

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const time = `${data.date || 'N/A'} ${data.time || ''}`;
            
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${data.patientName || 'N/A'}</td>
                <td>${data.doctorName || 'N/A'}</td>
                <td>${time}</td>
                <td><span class="badge badge-pending">${data.status || 'Pending'}</span></td>
                <td>
                    <button class="btn btn-success" style="padding: 0.25rem 0.5rem;" title="Confirm"><i class="fa-solid fa-check"></i></button>
                    <button class="btn btn-danger" style="padding: 0.25rem 0.5rem;" title="Cancel"><i class="fa-solid fa-xmark"></i></button>
                </td>
            `;
            tableBody.appendChild(tr);
        });
    }, (error) => console.error(error));
}

function loadPatients() {
    const tableBody = document.getElementById('receptionistPatientsTableBody');
    if (!tableBody) return;

    const q = query(collection(db, 'users'), where('role', '==', 'patient'));
    onSnapshot(q, (snapshot) => {
        tableBody.innerHTML = '';
        if (snapshot.empty) {
            tableBody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No patients registered.</td></tr>';
            return;
        }

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const regDate = data.createdAt ? new Date(data.createdAt.toDate()).toLocaleDateString() : 'N/A';
            
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${data.fullName}</td>
                <td>${data.email}</td>
                <td>${regDate}</td>
                <td>
                    <button class="btn btn-outline edit-pat-btn" data-id="${docSnap.id}" data-name="${data.fullName}" data-email="${data.email}" style="padding: 0.25rem 0.5rem;"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn btn-danger delete-pat-btn" data-id="${docSnap.id}" style="padding: 0.25rem 0.5rem;"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tableBody.appendChild(tr);
        });

        // Add event listeners for edit and delete buttons
        document.querySelectorAll('.edit-pat-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const button = e.currentTarget;
                openEditPatientModal(button.dataset.id, button.dataset.name, button.dataset.email);
            });
        });

        document.querySelectorAll('.delete-pat-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                if(confirm("Are you sure you want to delete this patient profile?")) {
                    const id = e.currentTarget.dataset.id;
                    try {
                        await deleteDoc(doc(db, 'users', id));
                        alert('Patient deleted.');
                    } catch(err) {
                        console.error('Delete error:', err);
                        alert('Error deleting patient.');
                    }
                }
            });
        });

    }, (error) => console.error(error));
}

function openEditPatientModal(id, name, email) {
    document.getElementById('editPatId').value = id;
    document.getElementById('editPatName').value = name;
    document.getElementById('editPatEmail').value = email;
    document.getElementById('editPatientModal').classList.add('show');
}

function setupEditPatientModal() {
    const editModal = document.getElementById('editPatientModal');
    const closeBtn = document.getElementById('closeEditPatientModal');
    const cancelBtn = document.getElementById('cancelEditPatBtn');
    const editForm = document.getElementById('editPatientForm');

    if (closeBtn) closeBtn.addEventListener('click', () => editModal.classList.remove('show'));
    if (cancelBtn) cancelBtn.addEventListener('click', () => editModal.classList.remove('show'));

    if (editForm) {
        editForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('editPatId').value;
            const newName = document.getElementById('editPatName').value.trim();

            try {
                const userRef = doc(db, 'users', id);
                await updateDoc(userRef, {
                    fullName: newName
                });
                
                alert('Patient updated successfully!');
                editModal.classList.remove('show');
            } catch (err) {
                console.error("Update Error:", err);
                alert("Failed to update patient: " + err.message);
            }
        });
    }
}
