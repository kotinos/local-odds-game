// State
let currentPlayer = localStorage.getItem('playerName') || '';
let questions = [];
let leaderboard = [];
let selectedQuestionId = null;
let selectedOptionId = null;
let socket = null;
let viewingPlayerDetails = null; // player name if modal is open, null otherwise
let sessionEnded = false; // true when admin has finalized the session

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
  initializeApp();
  initAdmin();
  initializeSocket();
});

function initializeApp() {
  // Check if player name exists
  if (!currentPlayer) {
    showNameModal();
  } else {
    updatePlayerDisplay();
    startApp();
  }

  // Set up event listeners
  setupEventListeners();
}

function setupEventListeners() {
  // Name modal
  document.getElementById('nameSubmit').addEventListener('click', submitPlayerName);
  document.getElementById('nameInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') submitPlayerName();
  });

  // Change name button
  document.getElementById('changeNameBtn').addEventListener('click', () => {
    showNameModal();
  });

  // Tab switching
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Confirm modal
  document.getElementById('confirmCancel').addEventListener('click', hideConfirmModal);
  document.getElementById('confirmSubmit').addEventListener('click', confirmBet);

  // Player details modal
  document.getElementById('playerModalClose').addEventListener('click', hidePlayerModal);
}

// Player Name Management
function showNameModal() {
  const modal = document.getElementById('nameModal');
  const input = document.getElementById('nameInput');
  modal.classList.remove('hidden');
  input.value = currentPlayer;
  input.focus();
}

function submitPlayerName() {
  const input = document.getElementById('nameInput');
  const name = input.value.trim();
  
  if (!name) {
    alert('Please enter a name!');
    return;
  }

  currentPlayer = name;
  localStorage.setItem('playerName', name);
  updatePlayerDisplay();
  document.getElementById('nameModal').classList.add('hidden');
  
  // Start app if this was first time
  if (questions.length === 0) {
    startApp();
  }
}

function updatePlayerDisplay() {
  document.getElementById('currentPlayerName').textContent = currentPlayer;
}

// App Start
function startApp() {
  fetchSessionStatus();
  fetchQuestions();
  fetchLeaderboard();
  fetchSettleUp();
  
  // Setup create question form if admin
  setupCreateQuestionForm();
}

// Socket.IO Setup
function initializeSocket() {
  socket = io();

  socket.on('connect', () => {
    console.log('✅ Connected to server');
    updateConnectionStatus(true);
  });

  socket.on('disconnect', () => {
    console.log('❌ Disconnected from server');
    updateConnectionStatus(false);
  });

  // Listen for question events
  socket.on('question:created', (question) => {
    console.log('New question created:', question);
    // Add to beginning of questions array
    questions.unshift(question);
    renderQuestions();
    updateFooterStats();
  });

  socket.on('question:closed', (question) => {
    console.log('Question closed:', question);
    updateQuestion(question);
    refreshPlayerModalIfOpen();
  });

  socket.on('question:settled', (question) => {
    console.log('Question settled:', question);
    updateQuestion(question);
    // Refresh leaderboard as payouts changed
    fetchLeaderboard();
    fetchSettleUp();
    refreshPlayerModalIfOpen();
  });

  socket.on('submission:new', (question) => {
    console.log('New submission:', question);
    updateQuestionWithAnimation(question);
    // Refresh leaderboard
    fetchLeaderboard();
    fetchSettleUp();
    refreshPlayerModalIfOpen();
  });

  socket.on('question:deleted', (data) => {
    console.log('Question deleted:', data.id);
    questions = questions.filter(q => q.id !== data.id);
    renderQuestions();
    updateFooterStats();
    // Refresh leaderboard
    fetchLeaderboard();
    refreshPlayerModalIfOpen();
  });

  // Session events
  socket.on('session:ended', (data) => {
    console.log('Session ended:', data);
    sessionEnded = true;
    applySessionLockdown();
    fetchSettleUp();
  });

  socket.on('session:reopened', () => {
    console.log('Session reopened');
    sessionEnded = false;
    removeSessionLockdown();
    fetchSettleUp();
  });
}

function updateConnectionStatus(connected) {
  const statusDot = document.querySelector('.status-dot');
  const statusContainer = document.getElementById('connectionStatus');
  
  if (statusDot) {
    if (connected) {
      statusDot.classList.add('connected');
      statusContainer.title = 'Connected - Live updates enabled';
    } else {
      statusDot.classList.remove('connected');
      statusContainer.title = 'Disconnected - Reconnecting...';
    }
  }
}

function updateQuestion(updatedQuestion) {
  const index = questions.findIndex(q => q.id === updatedQuestion.id);
  if (index !== -1) {
    questions[index] = updatedQuestion;
    renderQuestions();
    updateFooterStats();
  }
}

function updateQuestionWithAnimation(updatedQuestion) {
  const index = questions.findIndex(q => q.id === updatedQuestion.id);
  if (index !== -1) {
    const oldQuestion = questions[index];
    questions[index] = updatedQuestion;
    renderQuestions();
    updateFooterStats();
    
    // Animate the options that changed
    updatedQuestion.options.forEach((newOption, optionIndex) => {
      const oldOption = oldQuestion.options[optionIndex];
      if (oldOption && newOption.submission_count > oldOption.submission_count) {
        // This option got a new submission - animate it
        animateOptionUpdate(updatedQuestion.id, newOption.id);
      }
    });
  }
}

function animateOptionUpdate(questionId, optionId) {
  // Find the option element and add pulse animation
  const questionCard = document.querySelector(`[data-question-id="${questionId}"]`);
  if (questionCard) {
    const optionElement = questionCard.querySelector(`[data-option-id="${optionId}"]`);
    if (optionElement) {
      optionElement.classList.add('pulse-highlight');
      setTimeout(() => {
        optionElement.classList.remove('pulse-highlight');
      }, 800);
    }
  }
}

// Tab Switching
function switchTab(tabName) {
  // Update tab buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  // Update tab content
  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.toggle('active', content.id === `${tabName}Tab`);
  });

  // Refresh data when switching to settle-up tab
  if (tabName === 'settleup') {
    fetchSettleUp();
  }
}

// API Calls
async function fetchQuestions() {
  try {
    const url = currentPlayer 
      ? `/api/questions?player=${encodeURIComponent(currentPlayer)}`
      : '/api/questions';
    
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch questions');
    
    questions = await response.json();
    renderQuestions();
    updateFooterStats();
  } catch (error) {
    console.error('Error fetching questions:', error);
    showError('Failed to load questions');
  }
}

async function fetchLeaderboard() {
  try {
    const response = await fetch('/api/leaderboard');
    if (!response.ok) throw new Error('Failed to fetch leaderboard');
    
    leaderboard = await response.json();
    renderLeaderboard();
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
  }
}

async function submitBet(questionId, optionId) {
  if (sessionEnded) {
    showError('Session has ended. No more bets allowed.');
    return;
  }
  try {
    const response = await fetch(`/api/questions/${questionId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        player: currentPlayer,
        option_id: optionId
      })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to submit bet');
    }

    // Refresh questions to show updated state
    await fetchQuestions();
    showSuccess('Bet locked in! 🎲');
  } catch (error) {
    console.error('Error submitting bet:', error);
    if (error.message.includes('already submitted')) {
      showError('You already placed a bet on this question!');
    } else {
      showError(error.message);
    }
  }
}

// Rendering
function renderQuestions() {
  const container = document.getElementById('questionsContainer');
  
  if (questions.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No Questions Yet</h3>
        <p>Questions will appear here when they're added.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = questions.map(question => renderQuestionCard(question)).join('');
  
  // Attach event listeners to option items
  attachOptionListeners();
}

function renderQuestionCard(question) {
  const totalSubmissions = question.options.reduce((sum, opt) => sum + opt.submission_count, 0);
  const playerSubmission = getPlayerSubmission(question);
  const isOpen = question.status === 'open';
  const isSettled = question.status === 'settled';
  const playerWon = isSettled && playerSubmission && playerSubmission.option_id === question.correct_option_id;

  return `
    <div class="question-card" data-question-id="${question.id}">
      <div class="question-header">
        <h2 class="question-title">${escapeHtml(question.title)}</h2>
        <div class="badges">
          <span class="badge badge-type">${escapeHtml(question.type)}</span>
          <span class="badge badge-status ${question.status}">${question.status}</span>
        </div>
      </div>

      <div class="pot-info">
        <span class="pot-label">Total Pot</span>
        <span class="pot-amount">$${question.total_pot.toFixed(2)}</span>
      </div>

      <div class="options-list">
        ${question.options.map(option => renderOption(option, question, totalSubmissions, playerSubmission)).join('')}
      </div>

      ${isSettled && question.payout_per_winner ? `
        <div class="payout-info">
          Winners split: <strong>$${question.payout_per_winner.toFixed(2)}</strong> each
        </div>
      ` : ''}

      ${playerWon ? `
        <div class="win-message">
          🎉 You won $${question.payout_per_winner.toFixed(2)}!
        </div>
      ` : ''}

      ${renderAdminControls(question)}
    </div>
  `;
}

function renderOption(option, question, totalSubmissions, playerSubmission) {
  const percentage = totalSubmissions > 0 ? (option.submission_count / totalSubmissions * 100) : 0;
  const isPlayerChoice = playerSubmission && playerSubmission.option_id === option.id;
  const isCorrect = question.status === 'settled' && option.id === question.correct_option_id;
  const isIncorrect = question.status === 'settled' && option.id !== question.correct_option_id;
  const isDisabled = question.status !== 'open' || playerSubmission || sessionEnded;

  let classes = 'option-item';
  if (isDisabled) classes += ' disabled';
  if (isPlayerChoice) classes += ' selected';
  if (isCorrect) classes += ' correct';
  if (isIncorrect) classes += ' incorrect';

  // Build voter badges HTML
  let votersHtml = '';
  if (option.voters && option.voters.length > 0) {
    const badges = option.voters.map(v => {
      if (question.status === 'settled') {
        if (v.winner) {
          const payoutStr = v.payout ? ` +$${v.payout.toFixed(2)}` : '';
          return `<span class="voter-badge voter-winner">🏆 ${escapeHtml(v.player)}${payoutStr}</span>`;
        } else {
          return `<span class="voter-badge voter-loser">✗ ${escapeHtml(v.player)}</span>`;
        }
      } else {
        // closed
        return `<span class="voter-badge voter-neutral">${escapeHtml(v.player)}</span>`;
      }
    }).join('');
    votersHtml = `<div class="voter-divider"></div><div class="voters-list">${badges}</div>`;
  }

  return `
    <div class="${classes}" 
         data-question-id="${question.id}" 
         data-option-id="${option.id}"
         ${!isDisabled ? 'role="button" tabindex="0"' : ''}>
      <div class="option-header">
        <span class="option-label">
          ${escapeHtml(option.label)}
          ${isPlayerChoice ? ' ✓' : ''}
          ${isCorrect ? ' 🏆' : ''}
        </span>
        <div class="option-stats">
          <span class="option-count">${option.submission_count} bet${option.submission_count !== 1 ? 's' : ''}</span>
          ${totalSubmissions > 0 ? `<span class="option-odds">${percentage.toFixed(0)}%</span>` : ''}
        </div>
      </div>
      <div class="option-progress">
        <div class="option-progress-bar" style="width: ${percentage}%"></div>
      </div>
      ${votersHtml}
    </div>
  `;
}

function attachOptionListeners() {
  document.querySelectorAll('.option-item:not(.disabled)').forEach(item => {
    item.addEventListener('click', () => {
      const questionId = parseInt(item.dataset.questionId);
      const optionId = parseInt(item.dataset.optionId);
      showConfirmModal(questionId, optionId);
    });
  });
}

function getPlayerSubmission(question) {
  // Return the player's submission if it exists in the question data
  return question.player_submission || null;
}

function renderLeaderboard() {
  const container = document.getElementById('leaderboardContainer');
  
  if (leaderboard.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No Players Yet</h3>
        <p>The leaderboard will appear once bets are placed.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="leaderboard-legend">
      <span class="legend-item"><strong>Won</strong> = total payouts received</span>
      <span class="legend-sep">•</span>
      <span class="legend-item"><strong>Lost</strong> = staked on settled bets − won</span>
      <span class="legend-sep">•</span>
      <span class="legend-item"><strong>Net</strong> = won − all staked</span>
      <span class="legend-sep">•</span>
      <span class="legend-item"><strong>Unsettled</strong> = bets awaiting results</span>
      <span class="legend-sep">•</span>
      <span class="legend-item"><strong>ROI</strong> = return on settled bets</span>
    </div>
    <div class="leaderboard-table">
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Player</th>
            <th>Won</th>
            <th>Lost</th>
            <th>Net</th>
            <th>Settled</th>
            <th>Unsettled</th>
            <th>ROI</th>
          </tr>
        </thead>
        <tbody>
          ${leaderboard.map((player, index) => renderLeaderboardRow(player, index + 1)).join('')}
        </tbody>
      </table>
    </div>
  `;

  // Attach click listeners to player name links
  attachPlayerLinkListeners();
}

function renderLeaderboardRow(player, rank) {
  const netClass = player.net > 0 ? 'net-positive' : player.net < 0 ? 'net-negative' : 'net-zero';
  const netPrefix = player.net > 0 ? '+' : '';
  const wonClass = player.total_won > 0 ? 'val-won' : '';
  const lostClass = player.total_lost > 0 ? 'val-lost' : '';
  const roiClass = player.roi_settled > 0 ? 'net-positive' : player.roi_settled < 0 ? 'net-negative' : 'net-zero';
  const roiPrefix = player.roi_settled > 0 ? '+' : '';

  return `
    <tr>
      <td><span class="rank">#${rank}</span></td>
      <td class="player-name-cell"><a href="#" class="player-link" data-player="${escapeHtml(player.player)}">${escapeHtml(player.player)}</a></td>
      <td class="money-value ${wonClass}">$${player.total_won.toFixed(2)}</td>
      <td class="money-value ${lostClass}">$${player.total_lost.toFixed(2)}</td>
      <td class="money-value ${netClass}">${netPrefix}$${Math.abs(player.net).toFixed(2)}</td>
      <td class="count-cell">${player.settled_bets}</td>
      <td class="count-cell">${player.unsettled_bets}</td>
      <td class="money-value ${roiClass}">${roiPrefix}${player.roi_settled.toFixed(0)}%</td>
    </tr>
  `;
}

function updateFooterStats() {
  const activeCount = questions.filter(q => q.status === 'open').length;
  const totalPot = questions.reduce((sum, q) => sum + q.total_pot, 0);

  document.getElementById('activeQuestionsCount').textContent = 
    `${activeCount} active question${activeCount !== 1 ? 's' : ''}`;
  document.getElementById('totalPotAmount').textContent = 
    `$${totalPot.toFixed(2)} in play`;
}

// Confirmation Modal
function showConfirmModal(questionId, optionId) {
  const question = questions.find(q => q.id === questionId);
  const option = question.options.find(o => o.id === optionId);

  selectedQuestionId = questionId;
  selectedOptionId = optionId;

  document.getElementById('confirmMessage').textContent = 
    `Lock in "${option.label}" for $1.00?`;
  document.getElementById('confirmModal').classList.remove('hidden');
}

function hideConfirmModal() {
  document.getElementById('confirmModal').classList.add('hidden');
  selectedQuestionId = null;
  selectedOptionId = null;
}

async function confirmBet() {
  const questionId = selectedQuestionId;
  const optionId = selectedOptionId;
  hideConfirmModal();
  await submitBet(questionId, optionId);
}

// ── Player Details Modal ────────────────────────────────────────────

function attachPlayerLinkListeners() {
  document.querySelectorAll('.player-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const playerName = link.dataset.player;
      showPlayerModal(playerName);
    });
  });
}

async function showPlayerModal(playerName) {
  viewingPlayerDetails = playerName;
  const modal = document.getElementById('playerModal');
  const body = document.getElementById('playerModalBody');
  body.innerHTML = '<div class="loading">Loading…</div>';
  modal.classList.remove('hidden');
  await fetchAndRenderPlayerDetails(playerName);
}

function hidePlayerModal() {
  viewingPlayerDetails = null;
  document.getElementById('playerModal').classList.add('hidden');
}

function refreshPlayerModalIfOpen() {
  if (viewingPlayerDetails) {
    fetchAndRenderPlayerDetails(viewingPlayerDetails);
  }
}

async function fetchAndRenderPlayerDetails(playerName) {
  try {
    const response = await fetch(`/api/players/${encodeURIComponent(playerName)}/bets`);
    if (!response.ok) throw new Error('Failed to load player data');
    const data = await response.json();
    renderPlayerDetails(data);
  } catch (err) {
    console.error('Error fetching player details:', err);
    document.getElementById('playerModalBody').innerHTML =
      '<div class="empty-state"><h3>Error loading player data</h3></div>';
  }
}

function renderPlayerDetails(data) {
  const s = data.summary;
  const netClass = s.net > 0 ? 'net-positive' : s.net < 0 ? 'net-negative' : 'net-zero';
  const netPrefix = s.net > 0 ? '+' : '';

  const unsettledBets = data.bets.filter(b => b.question_status !== 'settled');
  const settledBets   = data.bets.filter(b => b.question_status === 'settled');

  document.getElementById('playerModalBody').innerHTML = `
    <h3>📊 ${escapeHtml(data.player)}</h3>
    <div class="pd-summary">
      <div class="pd-stat">
        <span class="pd-stat-value val-won">$${s.total_won.toFixed(2)}</span>
        <span class="pd-stat-label">Won</span>
      </div>
      <div class="pd-stat">
        <span class="pd-stat-value val-lost">$${s.total_lost.toFixed(2)}</span>
        <span class="pd-stat-label">Lost</span>
      </div>
      <div class="pd-stat">
        <span class="pd-stat-value ${netClass}">${netPrefix}$${Math.abs(s.net).toFixed(2)}</span>
        <span class="pd-stat-label">Net</span>
      </div>
      <div class="pd-stat">
        <span class="pd-stat-value">${s.settled_bets}</span>
        <span class="pd-stat-label">Settled</span>
      </div>
      <div class="pd-stat">
        <span class="pd-stat-value">${s.unsettled_bets}</span>
        <span class="pd-stat-label">Unsettled</span>
      </div>
    </div>

    ${unsettledBets.length > 0 ? `
      <h4 class="pd-section-title">⏳ Unsettled Bets</h4>
      <div class="pd-bet-list">
        ${unsettledBets.map(renderPlayerBetRow).join('')}
      </div>
    ` : ''}

    ${settledBets.length > 0 ? `
      <h4 class="pd-section-title">✅ Settled Bets</h4>
      <div class="pd-bet-list">
        ${settledBets.map(renderPlayerBetRow).join('')}
      </div>
    ` : ''}
  `;
}

function renderPlayerBetRow(bet) {
  const isSettled = bet.question_status === 'settled';
  let rowClass = 'pd-bet-row';
  let resultHtml = '';

  if (isSettled) {
    if (bet.is_correct) {
      rowClass += ' pd-bet-correct';
      const profitStr = bet.payout > 0 ? `+$${bet.payout.toFixed(2)}` : '$0.00';
      resultHtml = `<span class="pd-result pd-result-win">✓ ${profitStr}</span>`;
    } else {
      rowClass += ' pd-bet-incorrect';
      resultHtml = `<span class="pd-result pd-result-loss">✗ -$1.00</span>`;
    }
  } else {
    resultHtml = `<span class="badge badge-status ${bet.question_status}">${bet.question_status}</span>`;
  }

  return `
    <div class="${rowClass}">
      <div class="pd-bet-main">
        <span class="pd-bet-question">${escapeHtml(bet.question_title)}</span>
        <span class="pd-bet-pick">Picked: <strong>${escapeHtml(bet.picked_option_label)}</strong></span>
        ${isSettled && !bet.is_correct ? `<span class="pd-bet-answer">Answer: <strong>${escapeHtml(bet.correct_option_label)}</strong></span>` : ''}
      </div>
      <div class="pd-bet-result">
        ${resultHtml}
      </div>
    </div>
  `;
}

// Utility Functions
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showError(message) {
  // Simple alert for now - could be enhanced with a toast notification
  alert('❌ ' + message);
}

function showSuccess(message) {
  // Simple alert for now - could be enhanced with a toast notification
  alert('✅ ' + message);
}

// ── Session & Settle Up ─────────────────────────────────────────────

async function fetchSessionStatus() {
  try {
    const response = await fetch('/api/session');
    if (!response.ok) return;
    const data = await response.json();
    sessionEnded = data.ended;
    if (sessionEnded) {
      applySessionLockdown();
    }
  } catch (err) {
    console.error('Error fetching session status:', err);
  }
}

function applySessionLockdown() {
  document.getElementById('sessionEndedBanner').classList.remove('hidden');
  // Re-render questions to remove interactive elements
  renderQuestions();
  // Hide create question section
  const createSection = document.getElementById('createQuestionSection');
  if (createSection) createSection.style.display = 'none';
}

function removeSessionLockdown() {
  document.getElementById('sessionEndedBanner').classList.add('hidden');
  renderQuestions();
  // Restore admin UI if logged in
  if (typeof updateAdminUI === 'function') updateAdminUI();
}

async function fetchSettleUp() {
  try {
    const response = await fetch('/api/session/settleup');
    if (!response.ok) throw new Error('Failed to fetch settle-up');
    const data = await response.json();
    renderSettleUp(data);
  } catch (err) {
    console.error('Error fetching settle-up:', err);
    document.getElementById('settleupContainer').innerHTML =
      '<div class="empty-state"><h3>Error loading settle-up data</h3></div>';
  }
}

function renderSettleUp(data) {
  const container = document.getElementById('settleupContainer');
  const isFinal = data.session_ended;
  const hasBalances = data.balances && data.balances.length > 0;

  if (!hasBalances) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No Bets Yet</h3>
        <p>Settle-up data will appear once bets are placed and questions are settled.</p>
      </div>
    `;
    return;
  }

  const statsHtml = data.stats ? `
    <div class="su-stats">
      <div class="su-stat-item">
        <span class="su-stat-value">${data.stats.total_questions}</span>
        <span class="su-stat-label">Total Questions</span>
      </div>
      <div class="su-stat-item">
        <span class="su-stat-value su-stat-settled">${data.stats.settled_questions}</span>
        <span class="su-stat-label">Settled</span>
      </div>
      <div class="su-stat-item">
        <span class="su-stat-value ${data.stats.unsettled_questions > 0 ? 'su-stat-warn' : ''}">${data.stats.unsettled_questions}</span>
        <span class="su-stat-label">Unsettled</span>
      </div>
    </div>
  ` : '';

  // Balances table
  const balancesRows = data.balances.map(b => {
    const netClass = b.net > 0.001 ? 'net-positive' : b.net < -0.001 ? 'net-negative' : 'net-zero';
    const netPrefix = b.net > 0 ? '+' : '';
    const emoji = b.net > 0.001 ? '💰' : b.net < -0.001 ? '📉' : '⚖️';
    return `
      <tr>
        <td>${emoji} <strong>${escapeHtml(b.player)}</strong></td>
        <td class="money-value">$${b.total_staked.toFixed(2)}</td>
        <td class="money-value val-won">$${b.total_won.toFixed(2)}</td>
        <td class="money-value ${netClass}">${netPrefix}$${Math.abs(b.net).toFixed(2)}</td>
      </tr>
    `;
  }).join('');

  // Transfers
  let transfersHtml = '';
  if (data.transfers.length > 0) {
    const transferRows = data.transfers.map((t, i) => `
      <div class="su-transfer-row">
        <span class="su-transfer-num">${i + 1}.</span>
        <span class="su-transfer-from">${escapeHtml(t.from)}</span>
        <span class="su-transfer-arrow">→</span>
        <span class="su-transfer-to">${escapeHtml(t.to)}</span>
        <span class="su-transfer-amount">$${t.amount.toFixed(2)}</span>
      </div>
    `).join('');

    transfersHtml = `
      <div class="su-section">
        <h3 class="su-section-title">💸 Payment Instructions</h3>
        <p class="su-section-desc">Minimized transfers to settle all debts:</p>
        <div class="su-transfers-list">
          ${transferRows}
        </div>
        <button class="btn-secondary btn-small-margin" onclick="copySettleUpSummary()">📋 Copy Summary</button>
      </div>
    `;
  } else {
    transfersHtml = `
      <div class="su-section">
        <h3 class="su-section-title">💸 Payment Instructions</h3>
        <p class="su-no-transfers">Everyone is even — no payments needed! 🎉</p>
      </div>
    `;
  }

  // Admin controls (end session / reopen)
  let adminHtml = '';
  if (typeof window.isAdmin === 'function' && window.isAdmin()) {
    if (!isFinal) {
      adminHtml = `
        <div class="su-admin-section">
          <h3 class="su-section-title">🔐 Admin: Finalize Session</h3>
          <p class="su-section-desc">Ending the session locks all bets and marks the results as final. No more bets, closes, settles, or deletions will be allowed.</p>
          ${data.stats && data.stats.unsettled_questions > 0 ? `
            <div class="su-warning">
              ⚠️ There are <strong>${data.stats.unsettled_questions}</strong> unsettled question(s). Consider settling them first.
            </div>
          ` : ''}
          <button class="btn-admin btn-admin-settle" onclick="endSession(${data.stats && data.stats.unsettled_questions > 0 ? 'true' : 'false'})">
            🔒 End Session & Finalize
          </button>
        </div>
      `;
    } else {
      adminHtml = `
        <div class="su-admin-section">
          <h3 class="su-section-title">🔐 Admin: Session Finalized</h3>
          <p class="su-section-desc">Session was ended${data.session_ended_at ? ' at ' + new Date(data.session_ended_at + 'Z').toLocaleString() : ''}.</p>
          <button class="btn-admin btn-admin-delete" onclick="reopenSession()">
            🔓 Reopen Session
          </button>
        </div>
      `;
    }
  }

  const statusBadge = isFinal
    ? '<span class="su-badge su-badge-final">✅ FINALIZED</span>'
    : '<span class="su-badge su-badge-preview">👀 PREVIEW</span>';

  container.innerHTML = `
    <div class="su-header">
      <h2>💸 Settle Up ${statusBadge}</h2>
      ${isFinal ? '<p class="su-finalized-note">Session is closed. These are the final results.</p>' : '<p class="su-preview-note">This is a live preview. Session is still active.</p>'}
    </div>

    ${statsHtml}

    <div class="su-section">
      <h3 class="su-section-title">📊 Player Balances</h3>
      <div class="su-table-wrap">
        <table class="su-table">
          <thead>
            <tr>
              <th>Player</th>
              <th>Staked</th>
              <th>Won</th>
              <th>Net</th>
            </tr>
          </thead>
          <tbody>
            ${balancesRows}
          </tbody>
        </table>
      </div>
    </div>

    ${transfersHtml}

    ${adminHtml}
  `;
}

// Settle Up actions
async function endSession(hasUnsettled) {
  if (hasUnsettled) {
    if (!confirm('⚠️ There are still unsettled questions. Are you sure you want to end the session?')) {
      return;
    }
  } else {
    if (!confirm('End the session and finalize all results? No more changes will be allowed.')) {
      return;
    }
  }

  try {
    const response = await fetch('/api/session/end', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': sessionStorage.getItem('adminPin') || ''
      },
      body: JSON.stringify({ force: true })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Failed to end session');
    }

    showSuccess('Session ended! All results are now final. 🔒');
    sessionEnded = true;
    applySessionLockdown();
    fetchSettleUp();
  } catch (err) {
    console.error('Error ending session:', err);
    showError(err.message);
  }
}

async function reopenSession() {
  if (!confirm('Reopen the session? This will allow new bets and changes again.')) return;

  try {
    const response = await fetch('/api/session/reopen', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': sessionStorage.getItem('adminPin') || ''
      }
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Failed to reopen session');
    }

    showSuccess('Session reopened! 🔓');
    sessionEnded = false;
    removeSessionLockdown();
    fetchSettleUp();
  } catch (err) {
    console.error('Error reopening session:', err);
    showError(err.message);
  }
}

function copySettleUpSummary() {
  // Build a text summary from the current settle-up DOM
  const rows = document.querySelectorAll('.su-transfer-row');
  if (rows.length === 0) {
    showError('No transfers to copy');
    return;
  }

  let text = '🏈 Super Bowl LX Bets — Settle Up\n';
  text += '━'.repeat(35) + '\n';
  rows.forEach(row => {
    const from = row.querySelector('.su-transfer-from').textContent;
    const to = row.querySelector('.su-transfer-to').textContent;
    const amount = row.querySelector('.su-transfer-amount').textContent;
    text += `${from} → ${to}: ${amount}\n`;
  });
  text += '━'.repeat(35) + '\n';
  text += 'Generated by LAN Betting App';

  navigator.clipboard.writeText(text).then(() => {
    showSuccess('Summary copied to clipboard! 📋');
  }).catch(() => {
    // Fallback
    prompt('Copy this summary:', text);
  });
}

// Make settle-up functions globally accessible
window.endSession = endSession;
window.reopenSession = reopenSession;
window.copySettleUpSummary = copySettleUpSummary;
