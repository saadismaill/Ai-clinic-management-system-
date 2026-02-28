// AI Integration configuration - Placeholder for real API keys
const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY_HERE"; // Replace with actual key
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${GEMINI_API_KEY}`;

/**
 * Smart Symptom Checker
 */
export async function analyzeSymptoms(age, gender, symptoms, history) {
    const prompt = `
    You are a professional medical AI assistant for a clinic. 
    Analyze the following patient data:
    - Age: ${age}
    - Gender: ${gender}
    - Symptoms: ${symptoms}
    - Medical History: ${history || 'None'}

    Provide a summary including:
    1. Possible conditions
    2. Risk level (Low/Medium/High)
    3. Suggested tests to confirm.
    Keep the response concise and formatted in simple HTML (using <h4> and <ul>).
    `;

    return await fetchFromGemini(prompt, "Symptom Checker");
}

/**
 * AI Prescription Explanation
 */
export async function explainPrescription(prescriptionText, toUrdu = false) {
    const langPrompt = toUrdu ? "Translate your explanation perfectly into Urdu script." : "Keep the explanation in simple English.";
    
    const prompt = `
    You are a friendly AI doctor assistant explaining a prescription to a patient.
    Prescription details: ${prescriptionText}

    Please provide:
    1. Simple explanation of what these meds are for.
    2. Directions on how to take them.
    3. Brief lifestyle/preventive advice related to this.
    ${langPrompt}
    Format the response using simple HTML tags (<h4>, <ul>, <p>). Do not use markdown backticks in the final output.
    `;

    return await fetchFromGemini(prompt, "Prescription Explainer");
}

/**
 * Core Fetch Wrapper with Fallback Handling
 */
async function fetchFromGemini(promptText, moduleName) {
    try {
        if(GEMINI_API_KEY === "YOUR_GEMINI_API_KEY_HERE") {
            throw new Error("API Key not configured");
        }

        const response = await fetch(GEMINI_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: promptText }] }]
            })
        });

        if (!response.ok) {
            throw new Error(`API returned ${response.status}`);
        }

        const data = await response.json();
        
        if (data.candidates && data.candidates.length > 0) {
            return data.candidates[0].content.parts[0].text;
        } else {
            throw new Error("Empty response from AI");
        }
    } catch (error) {
        console.warn(`[AI Fallback Triggered - ${moduleName}]:`, error.message);
        return getFallbackMessage(moduleName);
    }
}

function getFallbackMessage(moduleName) {
    if (moduleName === "Symptom Checker") {
        return `
            <div class="text-danger">
                <p><i class="fa-solid fa-triangle-exclamation"></i> <strong>AI Service Unavailable</strong></p>
                <p>The smartest AI is currently resting. However, based on standard protocols:</p>
                <ul>
                    <li>If symptoms are severe, refer to Emergency immediately.</li>
                    <li>Conduct standard vitals checks.</li>
                    <li>Consult the on-duty general physician.</li>
                </ul>
            </div>
        `;
    } else {
        return `
            <div class="text-warning">
                <p><i class="fa-solid fa-circle-exclamation"></i> <strong>Explanation Unavailable</strong></p>
                <p>Please refer to the doctor's direct notes or ask the pharmacist for medication instructions. A generic rule is to take medications with water after meals unless specified otherwise.</p>
            </div>
        `;
    }
}
