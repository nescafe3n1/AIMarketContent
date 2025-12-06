// --- Global Variables for Modal State ---
let creativeData = [];
let currentCreativeIndex = 0;

// --- Helper function to render a single creative card's HTML ---
function renderCreativeCard(creative, brief, index) {
    const riskClass = {
        'Safe & Clear': 'risk-safe',
        'Aggressive / Risky': 'risk-risky',
        'Low Clarity': 'risk-low-clarity'
    }[creative.clarity_score] || '';

    // Note: The h4 styling is forced bold/dark via CSS for consistency
    return `
        <div class="modal-creative-card" data-index="${index}">
            <h2 style="margin-top:0;">Creative #${index + 1} <span class="risk-label ${riskClass}">${creative.clarity_score}</span></h2>
            <p><strong>Platform:</strong> ${brief.platform}</p>
            <hr>
            
            <h4>Headline:</h4>
            <p>${creative.headline}</p>
            
            <h4>Body Copy:</h4>
            <p>${creative.body}</p>
            
            <h4>CTA Button:</h4>
            <p><strong>${creative.cta}</strong></p>
            <hr>
            
            <h4>🖼️ Image Prompt (${brief.platform === 'TikTok/Reels' ? '9:16' : '1:1 / 4:5'})</h4>
            <p><code>${creative.image_prompt}</code></p>
        </div>
    `;
}

// --- Function to update the modal view for the current creative ---
function updateModalView() {
    const modalBody = document.getElementById('modalBody');
    const prevButton = document.getElementById('prevButton');
    const nextButton = document.getElementById('nextButton');
    const counter = document.getElementById('creativeCounter');
    
    // Show only the current creative card
    const cards = modalBody.querySelectorAll('.modal-creative-card');
    cards.forEach((card, index) => {
        if (index === currentCreativeIndex) {
            card.style.display = 'block';
            // Trigger fade-in animation
            setTimeout(() => {
                card.style.opacity = '1';
            }, 10);
        } else {
            card.style.opacity = '0';
            card.style.display = 'none';
        }
    });

    // Update the counter
    counter.textContent = `${currentCreativeIndex + 1} / ${creativeData.length}`;

    // Enable/disable navigation buttons
    prevButton.disabled = currentCreativeIndex === 0;
    nextButton.disabled = currentCreativeIndex === creativeData.length - 1;
}

// --- Function to navigate through the creatives ---
function navigateCreatives(direction) {
    let newIndex = currentCreativeIndex + direction;
    
    if (newIndex >= 0 && newIndex < creativeData.length) {
        currentCreativeIndex = newIndex;
        updateModalView();
    }
}


// --- Main Form Submission Logic ---
document.getElementById('briefForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const loader = document.getElementById('loader');
    const outputsDiv = document.getElementById('creativeOutputs');
    const disclaimerDiv = document.getElementById('disclaimerArea');
    const alertBox = document.getElementById('generatingAlert');
    const reviewButton = document.getElementById('reviewCreativesButton');
    
    // Reset state
    creativeData = [];
    currentCreativeIndex = 0;
    reviewButton.style.display = 'none';

    // --- START GENERATION ACTIONS ---
    loader.style.display = 'inline-block';
    outputsDiv.innerHTML = '<h2>Generating...</h2><p>The AI is tuning the creative to the platform and compliance rules. Hold tight!</p>';
    disclaimerDiv.innerHTML = '';
    alertBox.classList.add('visible'); // Show the popup

    // Gather Input Data
    const brief = {
        industry: document.getElementById('industry').value,
        platform: document.getElementById('platform').value,
        objective: document.getElementById('objective').value,
        audience: document.getElementById('audience').value,
        message: document.getElementById('message').value,
    };

    try {
        // API Call
        const response = await fetch('/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(brief)
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        // Process Data
        const rawText = await response.json();
        const data = JSON.parse(rawText);
        creativeData = data.creatives; // Store the data globally
        
        // 1. Display Disclaimer/Compliance Notes
        if (data.suggested_disclaimer_text) {
            disclaimerDiv.innerHTML = `
                <div class="disclaimer-box">
                    <h3>⚠️ **IMPORTANT: REGULATORY ALERT**</h3>
                    <p><strong>Reason:</strong> ${data.compliance_notes.join(' ')}</p>
                    <p><strong>Required Disclaimer Text:</strong> <code>${data.suggested_disclaimer_text}</code></p>
                </div>
            `;
        } else {
             disclaimerDiv.innerHTML = '';
        }

        // 2. Prepare and display the Review Button
        if (creativeData && creativeData.length > 0) {
            // Populate the modal body with all cards
            const modalBody = document.getElementById('modalBody');
            modalBody.innerHTML = creativeData.map((creative, index) => renderCreativeCard(creative, brief, index)).join('');
            
            // Set up the button
            reviewButton.textContent = `Review Creatives (${creativeData.length})`;
            reviewButton.style.display = 'block';
            
            // Show the first creative and set up navigation
            currentCreativeIndex = 0;
            updateModalView();
            
            // Update the content and re-append the button (since innerHTML removes it)
            outputsDiv.innerHTML = '<h2>Creative Generation Complete!</h2><p>Click the button below to review your platform-ready creatives in the modal viewer.</p>';
            // Re-append the button after updating content
            outputsDiv.appendChild(reviewButton);

        } else {
             outputsDiv.innerHTML = '<h2>No Creatives Generated</h2><p>The AI did not return any creative variations. Please try adjusting your brief.</p>';
        }

    } catch (error) {
        outputsDiv.innerHTML = `<h2>Error</h2><p>Failed to generate creatives: ${error.message}. Please check the server logs and API key.</p>`;
        console.error(error);
    } finally {
        // --- END GENERATION ACTIONS ---
        loader.style.display = 'none';
        alertBox.classList.remove('visible'); // Hide the popup
    }
});


// --- MODAL EVENT LISTENERS ---

// Open Modal
document.getElementById('reviewCreativesButton').onclick = function() {
    const modal = document.getElementById('creativeModal');
    modal.style.display = "block";
    updateModalView(); // Ensure correct card is shown when opened
}

// Close Modal via X button
document.getElementsByClassName('close-button')[0].onclick = function() {
    document.getElementById('creativeModal').style.display = "none";
}

// Close Modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('creativeModal');
    if (event.target === modal) {
        modal.style.display = "none";
    }
}

// Navigation via buttons
document.getElementById('prevButton').onclick = () => navigateCreatives(-1);
document.getElementById('nextButton').onclick = () => navigateCreatives(1);


// Optional: Add keyboard navigation (left/right arrows)
document.onkeydown = function(e) {
    const modal = document.getElementById('creativeModal');
    if (modal.style.display === "block") {
        e = e || window.event;
        if (e.key === "ArrowLeft") {
            navigateCreatives(-1);
        } else if (e.key === "ArrowRight") {
            navigateCreatives(1);
        } else if (e.key === "Escape") {
            modal.style.display = "none";
        }
    }
};