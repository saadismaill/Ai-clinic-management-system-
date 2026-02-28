import { checkAuthGuard } from '../auth/guard.js';
import { db } from '../firebase-config.js';
import { explainPrescription } from '../ai.js';
import { collection, query, where, getDocs, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

document.addEventListener('DOMContentLoaded', () => {
    // 1. Secure Route
    checkAuthGuard('patient');

    // 2. Listen for userData to populate profile
    let interval = setInterval(() => {
        if(window.currentUserData) {
            clearInterval(interval);
            const welcomeName = document.getElementById('welcomeName');
            if(welcomeName) welcomeName.textContent = window.currentUserData.fullName;
            
            loadPrescriptions(window.currentUserData.uid);
        }
    }, 500);
});

function loadPrescriptions(patientId) {
    const list = document.getElementById('prescriptionList');
    if(!list) return;

    const q = query(collection(db, 'prescriptions'), where('patientId', '==', patientId));
    
    // We'll mock missing data visually for prototype
    onSnapshot(q, (snapshot) => {
        if (snapshot.empty) {
            list.innerHTML = `
                <tr>
                    <td colspan="4" class="text-center text-muted">No prescriptions found on record.</td>
                </tr>
            `;
            return;
        }
        
        list.innerHTML = '';
        snapshot.forEach(docSnap => {
            const data = docSnap.data();
            const tr = document.createElement('tr');
            const date = new Date(data.createdAt?.toDate()).toLocaleDateString() || 'Recent';

            tr.innerHTML = `
                <td>${date}</td>
                <td>${data.doctorName || 'Doctor'}</td>
                <td>${data.diagnosis || 'General Diagnosis'}</td>
                <td>
                    <button class="btn btn-outline btn-sm" style="padding:0.4rem 0.8rem; font-size:0.85rem;" onclick="downloadPDF('${data.diagnosis || 'Diagnosis'}', '${data.medicines || 'Medicines'}', '${data.doctorName || 'Doctor'}')"><i class="fa-solid fa-download"></i> PDF</button>
                    <button class="btn btn-primary btn-sm" style="padding:0.4rem 0.8rem; font-size:0.85rem;" onclick="explainAI('${data.medicines || 'Standard Meds'}')"><i class="fa-solid fa-wand-magic-sparkles"></i> AI Explain</button>
                </td>
            `;
            list.appendChild(tr);
        });
    }, err => {
        list.innerHTML = `<tr><td colspan="4" class="text-center text-danger">Error loading prescriptions.</td></tr>`;
    });
}

// Attach handlers to window for inline onclick use
window.downloadPDF = (diagnosis, medicines, doctorName) => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("AI Clinic", 20, 20);
    
    doc.setFontSize(14);
    doc.text("Medical Prescription", 20, 30);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 20, 45);
    doc.text(`Doctor: ${doctorName}`, 20, 55);
    doc.text(`Patient: ${window.currentUserData?.fullName || 'Patient'}`, 20, 65);
    
    doc.line(20, 75, 190, 75);
    
    doc.setFont("helvetica", "bold");
    doc.text("Diagnosis:", 20, 90);
    doc.setFont("helvetica", "normal");
    doc.text(diagnosis, 45, 90);
    
    doc.setFont("helvetica", "bold");
    doc.text("Prescribed Medicines:", 20, 110);
    doc.setFont("helvetica", "normal");
    
    const splitMeds = doc.splitTextToSize(medicines, 170);
    doc.text(splitMeds, 20, 120);
    
    doc.save(`Prescription_${new Date().getTime()}.pdf`);
};

window.explainAI = async (medicinesText) => {
    const modal = document.getElementById('explainModal');
    const closeBtn = document.getElementById('closeExplainBtn');
    const closeFooterBtn = document.getElementById('closeExplainFooter');
    const resultBox = document.getElementById('explainResult');
    const loader = document.getElementById('explainLoading');
    const urduToggle = document.getElementById('urduToggle');
    
    modal.classList.add('show');
    closeBtn.onclick = () => modal.classList.remove('show');
    closeFooterBtn.onclick = () => modal.classList.remove('show');

    // Make local copy to prevent closure issues if quickly toggled
    const fetchExplanation = async () => {
        resultBox.style.display = 'none';
        loader.style.display = 'block';
        
        try {
            const html = await explainPrescription(medicinesText, urduToggle.checked);
            resultBox.innerHTML = html;
        } catch (e) {
            resultBox.innerHTML = `<div class="text-danger">Failed to analyze: ${e.message}</div>`;
        } finally {
            loader.style.display = 'none';
            resultBox.style.display = 'block';
        }
    };
    
    fetchExplanation();
    
    urduToggle.onchange = () => {
        fetchExplanation();
    };
};
