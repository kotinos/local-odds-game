// Admin Panel Module
let adminPin = sessionStorage.getItem('adminPin') || '';
let isAdmin = false;

// Initialize admin functionality
function initAdmin() {
  // Check if already authenticated
  if (adminPin) {
    verifyStoredPin();
  }

  // Setup admin button listener
  const adminBtn = document.getElementById('adminBtn');
  if (adminBtn) {
    adminBtn.addEventListener('click', showAdminLogin);
  }

  // Setup logout listener
  const logoutBtn = document.getElementById('adminLogout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logoutAdmin);
  }
}

// Show admin login modal
function showAdminLogin() {
  const pin = prompt('Enter 4-digit admin PIN:');
  if (pin) {
    verifyPin(pin);
  }
}

// Verify PIN with server
async function verifyPin(pin) {
  try {
    const response = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });

    const data = await response.json();
    
    if (data.valid) {
      adminPin = pin;
      sessionStorage.setItem('adminPin', pin);
      isAdmin = true;
      updateAdminUI();
      showSuccess('Admin access granted! 🔓');
      // Refresh to show admin controls
      fetchQuestions();
    } else {
      showError('Invalid PIN');
    }
  } catch (error) {
    console.error('Error verifying PIN:', error);
    showError('Failed to verify PIN');
  }
}

// Verify stored PIN on load
async function verifyStoredPin() {
  try {
    const response = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: adminPin })
    });

    const data = await response.json();
    
    if (data.valid) {
      isAdmin = true;
      updateAdminUI();
    } else {
      // Invalid stored PIN, clear it
      sessionStorage.removeItem('adminPin');
      adminPin = '';
      isAdmin = false;
    }
  } catch (error) {
    console.error('Error verifying stored PIN:', error);
  }
}

// Logout admin
function logoutAdmin() {
  sessionStorage.removeItem('adminPin');
  adminPin = '';
  isAdmin = false;
  updateAdminUI();
  fetchQuestions();
  showSuccess('Logged out');
}

// Update UI based on admin status
function updateAdminUI() {
  const adminBtn = document.getElementById('adminBtn');
  const logoutBtn = document.getElementById('adminLogout');
  const createSection = document.getElementById('createQuestionSection');

  const isLocked = typeof sessionEnded !== 'undefined' && sessionEnded;

  if (isAdmin) {
    if (adminBtn) adminBtn.style.display = 'none';
    if (logoutBtn) logoutBtn.style.display = 'inline-flex';
    if (createSection) createSection.style.display = isLocked ? 'none' : 'block';
  } else {
    if (adminBtn) adminBtn.style.display = 'inline-flex';
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (createSection) createSection.style.display = 'none';
  }
}

// Create Question Form Handler
function setupCreateQuestionForm() {
  const form = document.getElementById('createQuestionForm');
  const addOptionBtn = document.getElementById('addOptionBtn');
  const optionsContainer = document.getElementById('optionsContainer');

  if (addOptionBtn) {
    addOptionBtn.addEventListener('click', (e) => {
      e.preventDefault();
      addOptionInput();
    });
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await createQuestion();
    });
  }

  // Initialize with 2 option inputs
  optionsContainer.innerHTML = '';
  addOptionInput();
  addOptionInput();
}

function addOptionInput() {
  const container = document.getElementById('optionsContainer');
  const optionDiv = document.createElement('div');
  optionDiv.className = 'option-input-group';
  
  const optionCount = container.children.length + 1;
  
  optionDiv.innerHTML = `
    <input type="text" class="option-input" placeholder="Option ${optionCount}" required>
    <button type="button" class="btn-remove-option" onclick="removeOptionInput(this)" ${optionCount <= 2 ? 'disabled' : ''}>×</button>
  `;
  
  container.appendChild(optionDiv);
  updateRemoveButtons();
}

function removeOptionInput(btn) {
  const container = document.getElementById('optionsContainer');
  if (container.children.length > 2) {
    btn.parentElement.remove();
    updateRemoveButtons();
    // Renumber placeholders
    Array.from(container.querySelectorAll('.option-input')).forEach((input, idx) => {
      if (!input.value) {
        input.placeholder = `Option ${idx + 1}`;
      }
    });
  }
}

function updateRemoveButtons() {
  const container = document.getElementById('optionsContainer');
  const removeButtons = container.querySelectorAll('.btn-remove-option');
  removeButtons.forEach(btn => {
    btn.disabled = container.children.length <= 2;
  });
}

async function createQuestion() {
  const title = document.getElementById('questionTitle').value.trim();
  const type = document.getElementById('questionType').value;
  const optionInputs = document.querySelectorAll('.option-input');
  const options = Array.from(optionInputs)
    .map(input => input.value.trim())
    .filter(val => val);

  if (!title) {
    showError('Title is required');
    return;
  }

  if (options.length < 2) {
    showError('At least 2 options are required');
    return;
  }

  try {
    const response = await fetch('/api/questions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': adminPin
      },
      body: JSON.stringify({ title, type, options })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to create question');
    }

    showSuccess('Question created! 🎲');
    
    // Reset form
    document.getElementById('createQuestionForm').reset();
    const container = document.getElementById('optionsContainer');
    container.innerHTML = '';
    addOptionInput();
    addOptionInput();
    
    // Refresh questions
    await fetchQuestions();
  } catch (error) {
    console.error('Error creating question:', error);
    showError(error.message);
  }
}

// Admin actions on questions
async function closeQuestion(questionId) {
  if (!confirm('Close betting on this question? No more bets will be accepted.')) {
    return;
  }

  try {
    const response = await fetch(`/api/questions/${questionId}/close`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': adminPin
      }
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to close question');
    }

    showSuccess('Betting closed! 🔒');
    await fetchQuestions();
  } catch (error) {
    console.error('Error closing question:', error);
    showError(error.message);
  }
}

async function settleQuestion(questionId, correctOptionId) {
  try {
    const response = await fetch(`/api/questions/${questionId}/settle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': adminPin
      },
      body: JSON.stringify({ correct_option_id: correctOptionId })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to settle question');
    }

    showSuccess('Question settled! 💰');
    await fetchQuestions();
    await fetchLeaderboard();
  } catch (error) {
    console.error('Error settling question:', error);
    showError(error.message);
  }
}

async function deleteQuestion(questionId) {
  if (!confirm('Delete this question? This will remove all bets and payouts. This cannot be undone.')) {
    return;
  }

  try {
    const response = await fetch(`/api/questions/${questionId}`, {
      method: 'DELETE',
      headers: {
        'x-admin-pin': adminPin
      }
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to delete question');
    }

    showSuccess('Question deleted');
    await fetchQuestions();
    await fetchLeaderboard();
  } catch (error) {
    console.error('Error deleting question:', error);
    showError(error.message);
  }
}

function showSettleModal(questionId, options) {
  const modal = document.getElementById('settleModal');
  const optionsContainer = document.getElementById('settleOptionsContainer');
  
  optionsContainer.innerHTML = options.map(option => `
    <button class="settle-option-btn" onclick="confirmSettle(${questionId}, ${option.id}, '${escapeHtml(option.label)}')">
      ${escapeHtml(option.label)}
    </button>
  `).join('');
  
  modal.classList.remove('hidden');
}

function hideSettleModal() {
  document.getElementById('settleModal').classList.add('hidden');
}

function confirmSettle(questionId, optionId, optionLabel) {
  hideSettleModal();
  if (confirm(`Confirm "${optionLabel}" as the correct answer?`)) {
    settleQuestion(questionId, optionId);
  }
}

// Render admin controls on question cards
function renderAdminControls(question) {
  if (!isAdmin) return '';
  if (typeof sessionEnded !== 'undefined' && sessionEnded) {
    return `
      <div class="admin-controls" style="opacity: 0.5;">
        <div class="admin-label">Admin Controls (Session Ended)</div>
        <div class="admin-actions">
          <span style="color: var(--text-secondary); font-size: 0.85rem;">🔒 All actions locked</span>
        </div>
      </div>
    `;
  }

  const canClose = question.status === 'open';
  const canSettle = question.status === 'closed';
  const canDelete = true;

  return `
    <div class="admin-controls">
      <div class="admin-label">Admin Controls</div>
      <div class="admin-actions">
        ${canClose ? `
          <button class="btn-admin btn-admin-close" onclick="closeQuestion(${question.id})">
            🔒 Close Betting
          </button>
        ` : ''}
        ${canSettle ? `
          <button class="btn-admin btn-admin-settle" onclick="showSettleModal(${question.id}, ${JSON.stringify(question.options).replace(/"/g, '&quot;')})">
            💰 Settle
          </button>
        ` : ''}
        ${canDelete ? `
          <button class="btn-admin btn-admin-delete" onclick="deleteQuestion(${question.id})">
            🗑️ Delete
          </button>
        ` : ''}
      </div>
    </div>
  `;
}

// Export functions to global scope
window.initAdmin = initAdmin;
window.setupCreateQuestionForm = setupCreateQuestionForm;
window.closeQuestion = closeQuestion;
window.settleQuestion = settleQuestion;
window.deleteQuestion = deleteQuestion;
window.showSettleModal = showSettleModal;
window.hideSettleModal = hideSettleModal;
window.confirmSettle = confirmSettle;
window.renderAdminControls = renderAdminControls;
window.removeOptionInput = removeOptionInput;
window.isAdmin = () => isAdmin;
