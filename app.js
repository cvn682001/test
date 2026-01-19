/* ============================================
   RU-BERS 住宅能效輔導士線上模擬考核平台
   Application Logic
   ============================================ */

// Configuration
const CONFIG = {
    SHEET_ID: '1GZSMXxJXvPHshkypQa1QN2RZyO-dcjAbLQCmZds-zxk',
    TF_SHEET_NAME: '是非題題庫(210題)',
    MC_SHEET_NAME: '選擇題題庫(400題)',
    TF_QUESTION_COUNT: 20,
    MC_QUESTION_COUNT: 30,
    POINTS_PER_QUESTION: 2
};

// State
let state = {
    userData: null,
    tfQuestions: [],
    mcQuestions: [],
    selectedTfQuestions: [],
    selectedMcQuestions: [],
    answers: {
        tf: {},
        mc: {}
    }
};

// DOM Elements
const elements = {
    registrationSection: document.getElementById('registration-section'),
    examSection: document.getElementById('exam-section'),
    resultsSection: document.getElementById('results-section'),
    registrationForm: document.getElementById('registration-form'),
    tfQuestionsContainer: document.getElementById('tf-questions'),
    mcQuestionsContainer: document.getElementById('mc-questions'),
    submitExamBtn: document.getElementById('submit-exam'),
    downloadPdfBtn: document.getElementById('download-pdf'),
    retakeExamBtn: document.getElementById('retake-exam'),
    loadingOverlay: document.getElementById('loading-overlay'),
    progressFill: document.getElementById('progress-fill'),
    progressText: document.getElementById('progress-text'),
    progressPercent: document.getElementById('progress-percent'),
    userDisplayName: document.getElementById('user-display-name'),
    userDisplayOrg: document.getElementById('user-display-org'),
    finalScore: document.getElementById('final-score'),
    tfCorrect: document.getElementById('tf-correct'),
    mcCorrect: document.getElementById('mc-correct'),
    tfReview: document.getElementById('tf-review'),
    mcReview: document.getElementById('mc-review')
};

// ============================================
// Google Sheets Data Fetching
// ============================================

async function fetchSheetData(sheetName) {
    const url = `https://docs.google.com/spreadsheets/d/${CONFIG.SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;

    try {
        const response = await fetch(url);
        const text = await response.text();

        // Parse the JSONP response
        const jsonStart = text.indexOf('{');
        const jsonEnd = text.lastIndexOf('}');
        const jsonString = text.substring(jsonStart, jsonEnd + 1);
        const data = JSON.parse(jsonString);

        return parseSheetData(data);
    } catch (error) {
        console.error(`Error fetching sheet ${sheetName}:`, error);
        throw error;
    }
}

function parseSheetData(data) {
    const rows = data.table.rows;
    const cols = data.table.cols;

    // Get header names
    const headers = cols.map(col => col.label || '');

    // Parse rows
    const result = [];
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const item = {};

        for (let j = 0; j < row.c.length; j++) {
            const cell = row.c[j];
            const header = headers[j] || `col${j}`;
            item[header] = cell ? (cell.v || '') : '';
        }

        // Only add if has question content
        if (item['題目']) {
            result.push(item);
        }
    }

    return result;
}

// ============================================
// Question Selection
// ============================================

function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function selectRandomQuestions(questions, count) {
    const shuffled = shuffleArray(questions);
    return shuffled.slice(0, count);
}

// ============================================
// Render Questions
// ============================================

function renderTfQuestions() {
    elements.tfQuestionsContainer.innerHTML = '';

    state.selectedTfQuestions.forEach((question, index) => {
        const questionNum = index + 1;
        const html = `
            <div class="question-item" data-question-id="tf-${index}">
                <span class="question-number">${questionNum}</span>
                <p class="question-text">${question['題目']}</p>
                <div class="options-group tf-options">
                    <div class="tf-option">
                        <label class="option-label">
                            <input type="radio" name="tf-${index}" value="O">
                            <span class="option-radio"></span>
                            <span class="option-text">⭕ 是</span>
                        </label>
                    </div>
                    <div class="tf-option">
                        <label class="option-label">
                            <input type="radio" name="tf-${index}" value="X">
                            <span class="option-radio"></span>
                            <span class="option-text">❌ 非</span>
                        </label>
                    </div>
                </div>
            </div>
        `;
        elements.tfQuestionsContainer.insertAdjacentHTML('beforeend', html);
    });

    // Add event listeners
    elements.tfQuestionsContainer.querySelectorAll('input[type="radio"]').forEach(input => {
        input.addEventListener('change', handleAnswerChange);
    });
}

function renderMcQuestions() {
    elements.mcQuestionsContainer.innerHTML = '';

    state.selectedMcQuestions.forEach((question, index) => {
        const questionNum = index + 1;
        const options = ['A', 'B', 'C', 'D'];

        let optionsHtml = '';
        options.forEach(opt => {
            const optionText = question[`選項${opt}`];
            if (optionText) {
                optionsHtml += `
                    <label class="option-label">
                        <input type="radio" name="mc-${index}" value="${opt}">
                        <span class="option-radio"></span>
                        <span class="option-text"><strong>(${opt})</strong> ${optionText}</span>
                    </label>
                `;
            }
        });

        const html = `
            <div class="question-item" data-question-id="mc-${index}">
                <span class="question-number">${questionNum}</span>
                <p class="question-text">${question['題目']}</p>
                <div class="options-group">
                    ${optionsHtml}
                </div>
            </div>
        `;
        elements.mcQuestionsContainer.insertAdjacentHTML('beforeend', html);
    });

    // Add event listeners
    elements.mcQuestionsContainer.querySelectorAll('input[type="radio"]').forEach(input => {
        input.addEventListener('change', handleAnswerChange);
    });
}

// ============================================
// Answer Handling
// ============================================

function handleAnswerChange(event) {
    const input = event.target;
    const name = input.name;
    const value = input.value;
    const [type, indexStr] = name.split('-');
    const index = parseInt(indexStr);

    // Update state
    if (type === 'tf') {
        state.answers.tf[index] = value;
    } else {
        state.answers.mc[index] = value;
    }

    // Mark question as answered
    const questionItem = input.closest('.question-item');
    questionItem.classList.add('answered');

    // Update progress
    updateProgress();

    // Check if all answered
    checkAllAnswered();
}

function updateProgress() {
    const tfAnswered = Object.keys(state.answers.tf).length;
    const mcAnswered = Object.keys(state.answers.mc).length;
    const total = CONFIG.TF_QUESTION_COUNT + CONFIG.MC_QUESTION_COUNT;
    const answered = tfAnswered + mcAnswered;
    const percent = Math.round((answered / total) * 100);

    elements.progressFill.style.width = `${percent}%`;
    elements.progressText.textContent = `作答進度：${answered} / ${total}`;
    elements.progressPercent.textContent = `${percent}%`;
}

function checkAllAnswered() {
    const tfAnswered = Object.keys(state.answers.tf).length;
    const mcAnswered = Object.keys(state.answers.mc).length;
    const tfMissing = CONFIG.TF_QUESTION_COUNT - tfAnswered;
    const mcMissing = CONFIG.MC_QUESTION_COUNT - mcAnswered;
    const allAnswered = tfMissing === 0 && mcMissing === 0;

    // Always enable submit button
    elements.submitExamBtn.disabled = false;

    const hintEl = document.querySelector('.submit-hint');

    if (allAnswered) {
        elements.submitExamBtn.querySelector('span:first-child').textContent = '送出答案';
        hintEl.textContent = '✅ 已完成所有題目，可以送出了！';
        hintEl.style.color = '#16a34a';
        elements.submitExamBtn.style.animation = 'pulse 1.5s infinite';
    } else {
        let missingText = '尚有 ';
        if (tfMissing > 0) missingText += `${tfMissing} 題是非題`;
        if (tfMissing > 0 && mcMissing > 0) missingText += '、';
        if (mcMissing > 0) missingText += `${mcMissing} 題選擇題`;
        missingText += ' 未作答（仍可送出）';

        hintEl.textContent = missingText;
        hintEl.style.color = 'rgba(255, 255, 255, 0.7)';
        elements.submitExamBtn.style.animation = 'none';
    }
}

// Get list of unanswered question numbers
function getUnansweredQuestions() {
    const unansweredTf = [];
    const unansweredMc = [];

    for (let i = 0; i < CONFIG.TF_QUESTION_COUNT; i++) {
        if (state.answers.tf[i] === undefined) {
            unansweredTf.push(i + 1);
        }
    }

    for (let i = 0; i < CONFIG.MC_QUESTION_COUNT; i++) {
        if (state.answers.mc[i] === undefined) {
            unansweredMc.push(i + 1);
        }
    }

    return { unansweredTf, unansweredMc };
}

// ============================================
// Calculate Results
// ============================================

function calculateResults() {
    let tfCorrectCount = 0;
    let mcCorrectCount = 0;

    // Calculate TF correct
    state.selectedTfQuestions.forEach((question, index) => {
        const userAnswer = state.answers.tf[index];
        const correctAnswer = question['正確答案'];
        if (userAnswer === correctAnswer) {
            tfCorrectCount++;
        }
    });

    // Calculate MC correct
    state.selectedMcQuestions.forEach((question, index) => {
        const userAnswer = state.answers.mc[index];
        const correctAnswer = question['正確答案'];
        if (userAnswer === correctAnswer) {
            mcCorrectCount++;
        }
    });

    const totalCorrect = tfCorrectCount + mcCorrectCount;
    const totalScore = totalCorrect * CONFIG.POINTS_PER_QUESTION;

    return {
        tfCorrect: tfCorrectCount,
        mcCorrect: mcCorrectCount,
        totalCorrect,
        totalScore
    };
}

function renderResults(results) {
    // Update score display
    elements.finalScore.textContent = results.totalScore;
    elements.tfCorrect.textContent = results.tfCorrect;
    elements.mcCorrect.textContent = results.mcCorrect;

    // Render TF review
    elements.tfReview.innerHTML = '';
    state.selectedTfQuestions.forEach((question, index) => {
        const userAnswer = state.answers.tf[index] || '未作答';
        const correctAnswer = question['正確答案'];
        const isCorrect = userAnswer === correctAnswer;

        const html = `
            <div class="review-item ${isCorrect ? 'correct' : 'incorrect'}">
                <p class="review-question"><strong>${index + 1}.</strong> ${question['題目']}</p>
                <div class="review-answer">
                    <span class="your-answer">您的答案：${userAnswer === 'O' ? '⭕ 是' : userAnswer === 'X' ? '❌ 非' : userAnswer}</span>
                    <span class="correct-answer">正確答案：${correctAnswer === 'O' ? '⭕ 是' : '❌ 非'}</span>
                </div>
            </div>
        `;
        elements.tfReview.insertAdjacentHTML('beforeend', html);
    });

    // Render MC review
    elements.mcReview.innerHTML = '';
    state.selectedMcQuestions.forEach((question, index) => {
        const userAnswer = state.answers.mc[index] || '未作答';
        const correctAnswer = question['正確答案'];
        const isCorrect = userAnswer === correctAnswer;

        const correctOptionText = question[`選項${correctAnswer}`] || '';

        const html = `
            <div class="review-item ${isCorrect ? 'correct' : 'incorrect'}">
                <p class="review-question"><strong>${index + 1}.</strong> ${question['題目']}</p>
                <div class="review-answer">
                    <span class="your-answer">您的答案：(${userAnswer})</span>
                    <span class="correct-answer">正確答案：(${correctAnswer}) ${correctOptionText}</span>
                </div>
            </div>
        `;
        elements.mcReview.insertAdjacentHTML('beforeend', html);
    });
}

// ============================================
// PDF Generation
// ============================================

async function generatePDF() {
    const { jsPDF } = window.jspdf;

    // Show loading
    elements.loadingOverlay.querySelector('p').textContent = 'PDF 產生中...';
    elements.loadingOverlay.classList.remove('hidden');

    try {
        // Create a printable container
        const printContainer = document.createElement('div');
        printContainer.id = 'pdf-container';
        printContainer.style.cssText = `
            position: absolute;
            left: -9999px;
            top: 0;
            width: 794px;
            background: white;
            padding: 40px;
            font-family: 'Noto Sans TC', sans-serif;
        `;

        const results = calculateResults();
        const now = new Date();
        const dateStr = now.toLocaleDateString('zh-TW', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });

        // Build HTML content
        let html = `
            <div style="text-align: center; margin-bottom: 30px; border-bottom: 3px solid #2563eb; padding-bottom: 20px;">
                <h1 style="font-size: 24px; color: #1e293b; margin: 0 0 10px 0;">🏠 RU-BERS 住宅能效輔導士</h1>
                <h2 style="font-size: 18px; color: #64748b; margin: 0; font-weight: normal;">線上模擬考核成績單</h2>
            </div>
            
            <div style="margin-bottom: 25px; padding: 15px; background: #f8fafc; border-radius: 8px;">
                <table style="width: 100%; font-size: 14px;">
                    <tr>
                        <td style="padding: 5px 10px;"><strong>姓名：</strong>${state.userData.name}</td>
                        <td style="padding: 5px 10px;"><strong>單位：</strong>${state.userData.organization}</td>
                    </tr>
                    <tr>
                        <td style="padding: 5px 10px;"><strong>職銜：</strong>${state.userData.title}</td>
                        <td style="padding: 5px 10px;"><strong>電話：</strong>${state.userData.phone}</td>
                    </tr>
                    <tr>
                        <td style="padding: 5px 10px;"><strong>Email：</strong>${state.userData.email}</td>
                        <td style="padding: 5px 10px;"><strong>測驗日期：</strong>${dateStr}</td>
                    </tr>
                </table>
            </div>
            
            <div style="text-align: center; margin-bottom: 30px; padding: 20px; background: linear-gradient(135deg, #2563eb, #8b5cf6); border-radius: 12px; color: white;">
                <div style="font-size: 48px; font-weight: bold;">${results.totalScore}</div>
                <div style="font-size: 18px;">總分 / 100</div>
                <div style="margin-top: 10px; font-size: 14px;">
                    是非題：${results.tfCorrect} / ${CONFIG.TF_QUESTION_COUNT} 題 ｜ 
                    選擇題：${results.mcCorrect} / ${CONFIG.MC_QUESTION_COUNT} 題
                </div>
            </div>
            
            <h3 style="font-size: 16px; color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin: 20px 0 15px 0;">
                📋 是非題答案對照
            </h3>
        `;

        // Add TF questions
        state.selectedTfQuestions.forEach((q, i) => {
            const userAns = state.answers.tf[i] || '未作答';
            const correctAns = q['正確答案'];
            const isCorrect = userAns === correctAns;
            const bgColor = isCorrect ? '#dcfce7' : '#fee2e2';
            const borderColor = isCorrect ? '#16a34a' : '#dc2626';

            html += `
                <div style="margin-bottom: 10px; padding: 10px; background: ${bgColor}; border-left: 4px solid ${borderColor}; border-radius: 4px; font-size: 13px;">
                    <div style="margin-bottom: 5px;"><strong>${i + 1}.</strong> ${q['題目']}</div>
                    <div style="color: #64748b;">
                        您的答案：<span style="font-weight: 600;">${userAns === 'O' ? '⭕是' : userAns === 'X' ? '❌非' : userAns}</span> ｜ 
                        正確答案：<span style="color: #16a34a; font-weight: 600;">${correctAns === 'O' ? '⭕是' : '❌非'}</span>
                        ${isCorrect ? ' ✓' : ' ✗'}
                    </div>
                </div>
            `;
        });

        html += `
            <h3 style="font-size: 16px; color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin: 25px 0 15px 0;">
                📋 選擇題答案對照
            </h3>
        `;

        // Add MC questions
        state.selectedMcQuestions.forEach((q, i) => {
            const userAns = state.answers.mc[i] || '未作答';
            const correctAns = q['正確答案'];
            const isCorrect = userAns === correctAns;
            const bgColor = isCorrect ? '#dcfce7' : '#fee2e2';
            const borderColor = isCorrect ? '#16a34a' : '#dc2626';
            const correctOptionText = q[`選項${correctAns}`] || '';

            html += `
                <div style="margin-bottom: 10px; padding: 10px; background: ${bgColor}; border-left: 4px solid ${borderColor}; border-radius: 4px; font-size: 13px;">
                    <div style="margin-bottom: 5px;"><strong>${i + 1}.</strong> ${q['題目']}</div>
                    <div style="color: #64748b;">
                        您的答案：<span style="font-weight: 600;">(${userAns})</span> ｜ 
                        正確答案：<span style="color: #16a34a; font-weight: 600;">(${correctAns}) ${correctOptionText}</span>
                        ${isCorrect ? ' ✓' : ' ✗'}
                    </div>
                </div>
            `;
        });

        html += `
            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0; color: #94a3b8; font-size: 12px;">
                © 2026 RU-BERS 住宅能效輔導士線上模擬考核平台 ｜ 題庫來源：內政部建築研究所
            </div>
        `;

        printContainer.innerHTML = html;
        document.body.appendChild(printContainer);

        // Use html2canvas to capture
        const canvas = await html2canvas(printContainer, {
            scale: 2,
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff'
        });

        // Remove the temp container
        document.body.removeChild(printContainer);

        // Create PDF
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();

        // Calculate dimensions
        const imgWidth = canvas.width;
        const imgHeight = canvas.height;
        const ratio = pdfWidth / (imgWidth / 2); // Adjust for scale: 2
        const imgScaledHeight = (imgHeight / 2) * ratio;

        // Add pages as needed
        let heightLeft = imgScaledHeight;
        let position = 0;

        pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, imgScaledHeight);
        heightLeft -= pdfHeight;

        while (heightLeft > 0) {
            position = heightLeft - imgScaledHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, imgScaledHeight);
            heightLeft -= pdfHeight;
        }

        // Save
        const fileName = `RU-BERS_成績單_${state.userData.name}_${now.toISOString().split('T')[0]}.pdf`;
        pdf.save(fileName);

    } catch (error) {
        console.error('PDF generation error:', error);
        alert('PDF 產生失敗：' + error.message);
    } finally {
        elements.loadingOverlay.querySelector('p').textContent = '題目載入中...';
        elements.loadingOverlay.classList.add('hidden');
    }
}

// ============================================
// Event Handlers
// ============================================

async function handleFormSubmit(event) {
    event.preventDefault();

    // Collect form data
    state.userData = {
        name: document.getElementById('name').value,
        organization: document.getElementById('organization').value,
        title: document.getElementById('title').value,
        phone: document.getElementById('phone').value,
        email: document.getElementById('email').value
    };

    // Show loading
    elements.loadingOverlay.classList.remove('hidden');

    try {
        // Fetch questions from Google Sheets
        const [tfData, mcData] = await Promise.all([
            fetchSheetData(CONFIG.TF_SHEET_NAME),
            fetchSheetData(CONFIG.MC_SHEET_NAME)
        ]);

        state.tfQuestions = tfData;
        state.mcQuestions = mcData;

        // Select random questions
        state.selectedTfQuestions = selectRandomQuestions(state.tfQuestions, CONFIG.TF_QUESTION_COUNT);
        state.selectedMcQuestions = selectRandomQuestions(state.mcQuestions, CONFIG.MC_QUESTION_COUNT);

        // Render questions
        renderTfQuestions();
        renderMcQuestions();

        // Update user display
        elements.userDisplayName.textContent = `👤 ${state.userData.name}`;
        elements.userDisplayOrg.textContent = state.userData.organization;

        // Switch sections
        elements.registrationSection.classList.add('hidden');
        elements.examSection.classList.remove('hidden');

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });

    } catch (error) {
        alert('載入題目時發生錯誤，請稍後再試。\n\n錯誤訊息：' + error.message);
    } finally {
        elements.loadingOverlay.classList.add('hidden');
    }
}

function handleSubmitExam() {
    if (elements.submitExamBtn.disabled) return;

    // Check for unanswered questions
    const { unansweredTf, unansweredMc } = getUnansweredQuestions();
    const hasUnanswered = unansweredTf.length > 0 || unansweredMc.length > 0;

    if (hasUnanswered) {
        // Show custom modal instead of browser confirm
        showConfirmModal(unansweredTf, unansweredMc);
        return;
    }

    // If all answered, submit directly
    submitExamResults();
}

// Show custom confirm modal
function showConfirmModal(unansweredTf, unansweredMc) {
    const modal = document.getElementById('confirm-modal');
    const messageEl = document.getElementById('modal-message');

    let messageHtml = '<p style="margin-bottom: 12px;">以下題目尚未作答：</p>';

    if (unansweredTf.length > 0) {
        messageHtml += `<p class="question-type">【是非題】</p>`;
        messageHtml += `<p class="question-numbers">第 ${unansweredTf.join('、')} 題</p>`;
    }
    if (unansweredMc.length > 0) {
        messageHtml += `<p class="question-type" style="margin-top: 12px;">【選擇題】</p>`;
        messageHtml += `<p class="question-numbers">第 ${unansweredMc.join('、')} 題</p>`;
    }

    messageHtml += '<p style="margin-top: 16px; color: #64748b;">未作答的題目將不計分。</p>';

    messageEl.innerHTML = messageHtml;
    modal.classList.remove('hidden');

    // Set up button handlers
    const confirmBtn = document.getElementById('modal-confirm');
    const cancelBtn = document.getElementById('modal-cancel');

    const handleConfirm = () => {
        modal.classList.add('hidden');
        submitExamResults();
        confirmBtn.removeEventListener('click', handleConfirm);
        cancelBtn.removeEventListener('click', handleCancel);
    };

    const handleCancel = () => {
        modal.classList.add('hidden');
        confirmBtn.removeEventListener('click', handleConfirm);
        cancelBtn.removeEventListener('click', handleCancel);
    };

    confirmBtn.addEventListener('click', handleConfirm);
    cancelBtn.addEventListener('click', handleCancel);
}

// Submit exam and show results
function submitExamResults() {
    // Calculate and show results
    const results = calculateResults();
    renderResults(results);

    // Show results section below exam (don't hide exam)
    elements.resultsSection.classList.remove('hidden');

    // Disable submit button and change text
    elements.submitExamBtn.disabled = true;
    elements.submitExamBtn.querySelector('span:first-child').textContent = '已送出';
    elements.submitExamBtn.style.animation = 'none';
    document.querySelector('.submit-hint').textContent = '答案已送出，請查看下方成績';
    document.querySelector('.submit-hint').style.color = '#16a34a';

    // Scroll to results
    elements.resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function handleRetakeExam() {
    // Reset state
    state.answers = { tf: {}, mc: {} };
    state.selectedTfQuestions = [];
    state.selectedMcQuestions = [];

    // Reset UI
    elements.resultsSection.classList.add('hidden');
    elements.registrationSection.classList.remove('hidden');
    elements.submitExamBtn.disabled = true;
    updateProgress();

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================
// Initialize
// ============================================

function init() {
    // Event listeners
    elements.registrationForm.addEventListener('submit', handleFormSubmit);
    elements.submitExamBtn.addEventListener('click', handleSubmitExam);
    elements.downloadPdfBtn.addEventListener('click', generatePDF);
    elements.retakeExamBtn.addEventListener('click', handleRetakeExam);

    console.log('RU-BERS Exam System initialized');
}

// Start app
document.addEventListener('DOMContentLoaded', init);
