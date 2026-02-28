import { checkAuthGuard } from '../auth/guard.js';
import { db } from '../firebase-config.js';
import { analyzeSymptoms } from '../ai.js';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

document.addEventListener('DOMContentLoaded', () => {
    // 1. Secure Route - Doctor Only
    checkAuthGuard('doctor');

    // 2. Load today's appointments
    // Normally we'd wait for user metadata to load, but the guard handles the UI updates for us
    // So we can set up listeners that depend on auth state
    
    setTimeout(() => {
        if(window.currentUserData) {
            loadAppointments(window.currentUserData.uid);
        }
    }, 1000); // Hacky delay to ensure guard finishes for prototype

    // AI Modal Logic
    const aiModal = document.getElementById('aiModal');
    const openAiBtn = document.getElementById('openAiBtn');
    const closeAiBtn = document.getElementById('closeAiBtn');
    const aiForm = document.getElementById('aiForm');
    const runAiBtn = document.getElementById('runAiBtn');
    const aiResult = document.getElementById('aiResult');

    if (openAiBtn && aiModal) {
        openAiBtn.addEventListener('click', () => aiModal.classList.add('show'));
        closeAiBtn.addEventListener('click', () => aiModal.classList.remove('show'));
    }

    if (aiForm) {
        aiForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const age = document.getElementById('aiAge').value;
            const gender = document.getElementById('aiGender').value;
            const symptoms = document.getElementById('aiSymptoms').value;
            const history = document.getElementById('aiHistory').value;

            runAiBtn.classList.add('loading');
            runAiBtn.disabled = true;
            aiResult.style.display = 'none';

            try {
                const resultHtml = await analyzeSymptoms(age, gender, symptoms, history);
                aiResult.innerHTML = resultHtml;
                aiResult.style.display = 'block';
            } catch (err) {
                console.error(err);
            } finally {
                runAiBtn.classList.remove('loading');
                runAiBtn.disabled = false;
            }
        });
    }

    // Prescription Modal Logic
    setupPrescriptionModal();
});

function loadAppointments(doctorId) {
    const tableBody = document.getElementById('appointmentsTableBody');
    if (!tableBody) return;

    // We fetch appointments assigned to this doctor. (For demo purposes, we fetch all).
    const q = query(collection(db, 'appointments'), where('doctorId', '==', doctorId));
    
    // Using onSnapshot to reflect new bookings from reception instantly
    onSnapshot(q, (snapshot) => {
        tableBody.innerHTML = '';
        if (snapshot.empty) {
            tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No appointments found for today.</td></tr>';
            return;
        }

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const id = docSnap.id;
            const time = data.date + ' ' + data.time;
            
            let badgeClass = 'badge-pending';
            if (data.status === 'Completed') badgeClass = 'badge-completed';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${time}</td>
                <td>${data.patientName || 'Unknown Patient'}</td>
                <td>${data.reason || 'General Consult'}</td>
                <td><span class="badge ${badgeClass}">${data.status || 'Pending'}</span></td>
                <td>
                    <button class="btn ${data.status === 'Completed' ? 'btn-outline' : 'btn-primary'} open-presc-btn" 
                        data-id="${id}" 
                        data-patientid="${data.patientId}" 
                        data-patientname="${data.patientName}" 
                        ${data.status === 'Completed' ? 'disabled' : ''}
                        style="padding: 0.4rem 0.8rem; font-size: 0.85rem">
                        ${data.status === 'Completed' ? 'View (Done)' : 'Consult'}
                    </button>
                </td>
            `;
            tableBody.appendChild(tr);
        });

        document.querySelectorAll('.open-presc-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const button = e.currentTarget;
                if (!button.disabled) {
                    openPrescriptionModal(
                        button.dataset.id, 
                        button.dataset.patientid, 
                        button.dataset.patientname
                    );
                }
            });
        });

    }, (error) => {
        console.error("Error loading appointments:", error);
        tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-danger">Failed to load appointments.</td></tr>';
    });
}

function openPrescriptionModal(appointmentId, patientId, patientName) {
    document.getElementById('prescAppointmentId').value = appointmentId;
    document.getElementById('prescPatientId').value = patientId;
    document.getElementById('prescPatientName').value = patientName;
    document.getElementById('prescDiagnosis').value = '';
    document.getElementById('prescMedicines').value = '';
    
    document.getElementById('prescriptionModal').classList.add('show');
}

function setupPrescriptionModal() {
    const pModal = document.getElementById('prescriptionModal');
    const closeBtn = document.getElementById('closePrescriptionModal');
    const cancelBtn = document.getElementById('cancelPrescriptionBtn');
    const pForm = document.getElementById('prescriptionForm');
    const saveBtn = document.getElementById('savePrescriptionBtn');

    if (closeBtn) closeBtn.addEventListener('click', () => pModal.classList.remove('show'));
    if (cancelBtn) cancelBtn.addEventListener('click', () => pModal.classList.remove('show'));

    if (pForm) {
        pForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const appointmentId = document.getElementById('prescAppointmentId').value;
            const patientId = document.getElementById('prescPatientId').value;
            const diagnosis = document.getElementById('prescDiagnosis').value;
            const medicines = document.getElementById('prescMedicines').value;

            try {
                saveBtn.disabled = true;
                saveBtn.innerText = 'Iterating...';

                // 1. Create Prescription Document
                await addDoc(collection(db, 'prescriptions'), {
                    patientId: patientId,
                    doctorId: window.currentUserData.uid,
                    doctorName: window.currentUserData.fullName,
                    diagnosis: diagnosis,
                    medicines: medicines,
                    createdAt: serverTimestamp()
                });

                // 2. Update Appointment Status to completed
                if (appointmentId) {
                    await updateDoc(doc(db, 'appointments', appointmentId), {
                        status: 'Completed'
                    });
                }

                alert('Prescription saved and appointment completed!');
                pModal.classList.remove('show');

            } catch (err) {
                console.error("Error saving prescription:", err);
                alert("Failed to save prescription: " + err.message);
            } finally {
                saveBtn.disabled = false;
                saveBtn.innerText = 'Save & Complete';
            }
        });
    }
}
