document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const analyzeBtn = document.getElementById('analyze-btn');
    const outputSection = document.getElementById('output-section');
    const loadingState = document.getElementById('loading-state');
    const fileDropZone = document.getElementById('file-drop-zone');
    const fileInput = document.getElementById('syllabus-file-input');
    const fileInfo = document.getElementById('file-info');
    const fileNameSpan = document.getElementById('file-name');
    
    let selectedFile = null;

    // --- File Upload Handling ---
    fileDropZone.addEventListener('click', () => fileInput.click());

    fileDropZone.addEventListener('dragover', (event) => {
        event.preventDefault();
        fileDropZone.classList.add('drag-over');
    });

    fileDropZone.addEventListener('dragleave', () => {
        fileDropZone.classList.remove('drag-over');
    });

    fileDropZone.addEventListener('drop', (event) => {
        event.preventDefault();
        fileDropZone.classList.remove('drag-over');
        if (event.dataTransfer.files.length) {
            handleFile(event.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) {
            handleFile(fileInput.files[0]);
        }
    });

    function handleFile(file) {
        if (file.type !== 'application/pdf') {
            alert('Please upload a PDF file.');
            return;
        }
        if (file.size > 10 * 1024 * 1024) { // 10MB limit
            alert('File size exceeds 10MB limit.');
            return;
        }
        selectedFile = file;
        fileNameSpan.textContent = file.name;
        fileInfo.style.display = 'block';
        fileDropZone.style.display = 'none';
    }

    // --- Analysis Logic ---
    analyzeBtn.addEventListener('click', async function() {
        if (!selectedFile) {
            alert('Please upload a syllabus PDF first.');
            return;
        }

        const region = document.getElementById('region').value;
        const degree = document.getElementById('degree').value;

        outputSection.style.display = 'none';
        loadingState.style.display = 'block';
        analyzeBtn.disabled = true;
        analyzeBtn.style.opacity = '0.6';

        try {
            const formData = new FormData();
            formData.append('syllabus', selectedFile, selectedFile.name);
            formData.append('region', region);
            formData.append('degree', degree);

            const n8nWebhookUrl = 'https://navyan8n.app.n8n.cloud/webhook/skill-mapper';

            const response = await fetch(n8nWebhookUrl, {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                throw new Error(`Network response was not ok: ${response.statusText}`);
            }

            // Get the response as text first to debug
            const responseText = await response.text();
            console.log("Raw response text:", responseText);
            
            // Try to parse as JSON
            let n8nResponse;
            try {
                n8nResponse = JSON.parse(responseText);
            } catch (e) {
                console.error("Failed to parse response as JSON:", e);
                throw new Error("Invalid JSON response from server");
            }
            
            console.log("Parsed JSON response:", n8nResponse);

            const results = parseN8nResponse(n8nResponse);
            console.log("Parsed results for display:", results);

            displayResults(results.jobSkills, results.syllabusSkills, results.missingSkills, results.recommendations);

        } catch (error) {
            console.error('Error during analysis:', error);
            alert('Failed to analyze syllabus. Please check the console for details.');
        } finally {
            loadingState.style.display = 'none';
            outputSection.style.display = 'block';
            analyzeBtn.disabled = false;
            analyzeBtn.style.opacity = '1';
            outputSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });

    /**
     * Parses the JSON response from n8n workflow.
     * @param {object} data - The JSON object from n8n.
     * @returns {object} - The structured data for the website.
     */
    function parseN8nResponse(data) {

    if (Array.isArray(data)) data = data[0];

    const result = {
        jobSkills: [],
        syllabusSkills: [],
        missingSkills: [],
        recommendations: {
            certifications: [],
            roadmap: {}
        }
    };

    if (data.job_skills) {
        result.jobSkills = data.job_skills.replace(/^=/, '').split(',').map(s => s.trim());
    }

    if (data.syllabus_skills) {
        result.syllabusSkills = data.syllabus_skills.replace(/^=/, '').split(',').map(s => s.trim());
    }

    if (data.missing_skills) {
        result.missingSkills = data.missing_skills.replace(/^=/, '').split(',').map(s => s.trim());
    }

    if (!data.ai_output) {
        console.error("ai_output missing");
        return result;
    }

    let raw = data.ai_output;

    raw = raw.startsWith('=') ? raw.slice(1) : raw;
    raw = raw.replace(/```json/g, '').replace(/```/g, '').trim();

    console.log("CLEAN AI STRING:", raw);

    let ai;
    try {
        ai = JSON.parse(raw);
    } catch (e) {
        console.error("JSON PARSE FAILED", e);
        return result;
    }

    console.log("PARSED AI OBJECT:", ai);

    if (Array.isArray(ai.certifications)) {
        result.recommendations.certifications = ai.certifications;
    }

    if (ai.roadmap) {
    result.recommendations.roadmap = ai.roadmap;
} else {
    console.error("roadmap NOT FOUND");
}

    console.log("FINAL ROADMAP OBJECT:", result.recommendations.roadmap);

    return result;
}
   function cleanMarkdown(text) {
    if (!text) return '';
    return text.replace(/\*\*/g, '');
}
 
    // This function displays the results.
    function displayResults(jobSkills, syllabusSkills, missingSkills, recommendations) {
        // Display job market skills
        const jobSkillsContainer = document.getElementById('job-skills');
        jobSkillsContainer.innerHTML = '';
        if(jobSkills && jobSkills.length > 0) {
            jobSkills.forEach(skill => {
                const skillTag = document.createElement('div');
                skillTag.className = 'skill-tag';
                skillTag.textContent = skill;
                jobSkillsContainer.appendChild(skillTag);
            });
        } else {
            jobSkillsContainer.innerHTML = '<p style="color: var(--text-secondary);">No skills data received.</p>';
        }
        
        // Display syllabus skills
        const syllabusSkillsContainer = document.getElementById('syllabus-skills');
        syllabusSkillsContainer.innerHTML = '';
        if(syllabusSkills && syllabusSkills.length > 0) {
            syllabusSkills.forEach(skill => {
                const skillTag = document.createElement('div');
                skillTag.className = 'skill-tag';
                skillTag.textContent = skill;
                syllabusSkillsContainer.appendChild(skillTag);
            });
        } else {
            syllabusSkillsContainer.innerHTML = '<p style="color: var(--text-secondary);">No syllabus skills found.</p>';
        }
        
        // Display missing skills
        const missingSkillsContainer = document.getElementById('missing-skills');
        missingSkillsContainer.innerHTML = '';
        if (missingSkills && missingSkills.length > 0) {
            missingSkills.forEach(skill => {
                const skillTag = document.createElement('div');
                skillTag.className = 'skill-tag missing-skill';
                skillTag.textContent = skill;
                missingSkillsContainer.appendChild(skillTag);
            });
        } else {
            missingSkillsContainer.innerHTML = '<p style="color: var(--text-secondary);">Great job! No critical skill gaps were found.</p>';
        }
        
        // Display certifications
        const certificationsContainer = document.getElementById('certifications');
        certificationsContainer.innerHTML = '';
        if (recommendations && recommendations.certifications && recommendations.certifications.length > 0) {
            recommendations.certifications.forEach(cert => {
                const certItem = document.createElement('div');
                certItem.className = 'cert-item';
                
                const certIcon = document.createElement('div');
                certIcon.className = 'cert-icon';
                certIcon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path></svg>';
                
                const certDetails = document.createElement('div');
                certDetails.innerHTML = `
                    <div style="font-weight: 600; color: var(--text-primary);">${cert.name}</div>
                    <div style="font-size: 0.9rem; color: var(--text-secondary);">${cert.provider || 'Provider'}</div>
                    <div style="font-size: 0.9rem; margin-top: 5px;">${cert.description}</div>
                `;
                
                certItem.appendChild(certIcon);
                certItem.appendChild(certDetails);
                certificationsContainer.appendChild(certItem);
            });
        } else {
            certificationsContainer.innerHTML = '<p style="color: var(--text-secondary);">No certifications available.</p>';
        }
        
        // Display roadmap
        const roadmapContainer = document.getElementById('roadmap');
roadmapContainer.innerHTML = '';

if (recommendations && recommendations.roadmap && Object.keys(recommendations.roadmap).length > 0) {

    Object.entries(recommendations.roadmap).forEach(([monthKey, monthData], index) => {

        const monthContainer = document.createElement('div');
        monthContainer.className = 'month-container';

        const monthTitle = document.createElement('div');
        monthTitle.className = 'month-title';
        monthTitle.textContent = `Month ${index + 1}`;
        monthContainer.appendChild(monthTitle);

        // Focus
        const focus = document.createElement('p');
        focus.innerHTML = `<strong>Focus:</strong> ${cleanMarkdown(monthData.focus)}`;
        monthContainer.appendChild(focus);

        // Activities
        if (monthData.activities?.length) {
            const ul = document.createElement('ul');
            monthData.activities.forEach(act => {
                const li = document.createElement('li');
                li.textContent = cleanMarkdown(act);
                ul.appendChild(li);
            });
            monthContainer.appendChild(ul);
        }

        // Milestones
        if (monthData.milestones?.length) {
            const milestoneTitle = document.createElement('p');
            milestoneTitle.innerHTML = `<strong>Milestones:</strong>`;
            monthContainer.appendChild(milestoneTitle);

            const ul = document.createElement('ul');
            monthData.milestones.forEach(ms => {
                const li = document.createElement('li');
                li.textContent = cleanMarkdown(ms);
                ul.appendChild(li);
            });
            monthContainer.appendChild(ul);
        }

        roadmapContainer.appendChild(monthContainer);
    });

} else {
    roadmapContainer.innerHTML = '<p style="color: var(--text-secondary);">No roadmap data available.</p>';
}
    }
});