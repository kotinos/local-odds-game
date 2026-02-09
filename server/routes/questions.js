const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyAdmin } = require('../middleware/auth');
const { isSessionEnded } = require('./session');

// Middleware: block mutations when session is ended
function requireActiveSession(req, res, next) {
  if (isSessionEnded()) {
    return res.status(403).json({ error: 'Session has ended. No more changes allowed.' });
  }
  next();
}

// Helper: attach voters to options based on question status
function attachVoters(options, questionId, status, correctOptionId, payoutPerWinner) {
  if (status === 'open') return options;

  // Get all submissions for this question
  const submissions = db.prepare(`
    SELECT s.player, s.option_id
    FROM submissions s
    WHERE s.question_id = ?
  `).all(questionId);

  const votersByOption = {};
  for (const sub of submissions) {
    if (!votersByOption[sub.option_id]) votersByOption[sub.option_id] = [];
    const voter = { player: sub.player };
    if (status === 'settled') {
      voter.winner = sub.option_id === correctOptionId;
      if (voter.winner && payoutPerWinner) {
        voter.payout = payoutPerWinner;
      }
    }
    votersByOption[sub.option_id].push(voter);
  }

  return options.map(opt => ({
    ...opt,
    voters: votersByOption[opt.id] || []
  }));
}

// Helper function to get full question data with options and stats
function getFullQuestion(questionId) {
  const question = db.prepare(`
    SELECT id, title, type, status, correct_option_id, created_at
    FROM questions
    WHERE id = ?
  `).get(questionId);

  if (!question) return null;

  // Get options with submission counts
  const options = db.prepare(`
    SELECT 
      o.id,
      o.label,
      COUNT(s.id) as submission_count
    FROM options o
    LEFT JOIN submissions s ON s.option_id = o.id
    WHERE o.question_id = ?
    GROUP BY o.id
  `).all(questionId);

  // Calculate total pot
  const potResult = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total_cents
    FROM submissions
    WHERE question_id = ?
  `).get(questionId);
  
  const total_pot = potResult.total_cents / 100;

  let payout_per_winner = 0;
  // If settled, calculate payout per winner
  if (question.status === 'settled' && question.correct_option_id) {
    const winnerCount = db.prepare(`
      SELECT COUNT(*) as count
      FROM submissions
      WHERE question_id = ? AND option_id = ?
    `).get(questionId, question.correct_option_id).count;

    payout_per_winner = winnerCount > 0 ? total_pot / winnerCount : 0;
  }

  const questionData = {
    ...question,
    options: attachVoters(options, questionId, question.status, question.correct_option_id, payout_per_winner),
    total_pot
  };

  if (payout_per_winner > 0) {
    questionData.payout_per_winner = payout_per_winner;
  }

  return questionData;
}

// GET /api/questions - Get all questions with options and submission stats
router.get('/', (req, res) => {
  try {
    const player = req.query.player; // Optional player name to get their submissions
    
    const questions = db.prepare(`
      SELECT id, title, type, status, correct_option_id, created_at
      FROM questions
      ORDER BY created_at DESC
    `).all();

    const result = questions.map(question => {
      // Get options with submission counts
      const options = db.prepare(`
        SELECT 
          o.id,
          o.label,
          COUNT(s.id) as submission_count
        FROM options o
        LEFT JOIN submissions s ON s.option_id = o.id
        WHERE o.question_id = ?
        GROUP BY o.id
      `).all(question.id);

      // Calculate total pot (sum of all submissions in cents, convert to dollars)
      const potResult = db.prepare(`
        SELECT COALESCE(SUM(amount), 0) as total_cents
        FROM submissions
        WHERE question_id = ?
      `).get(question.id);
      
      const total_pot = potResult.total_cents / 100;

      let payout_per_winner = 0;
      // If settled, calculate payout per winner
      if (question.status === 'settled' && question.correct_option_id) {
        const winnerCount = db.prepare(`
          SELECT COUNT(*) as count
          FROM submissions
          WHERE question_id = ? AND option_id = ?
        `).get(question.id, question.correct_option_id).count;

        payout_per_winner = winnerCount > 0 ? total_pot / winnerCount : 0;
      }

      const questionData = {
        ...question,
        options: attachVoters(options, question.id, question.status, question.correct_option_id, payout_per_winner),
        total_pot
      };

      // Get player's submission if player name provided
      if (player) {
        const playerSubmission = db.prepare(`
          SELECT option_id
          FROM submissions
          WHERE question_id = ? AND player = ?
        `).get(question.id, player);
        
        questionData.player_submission = playerSubmission || null;
      }

      if (payout_per_winner > 0) {
        questionData.payout_per_winner = payout_per_winner;
      }

      return questionData;
    });

    res.json(result);
  } catch (error) {
    console.error('Error fetching questions:', error);
    res.status(500).json({ error: 'Failed to fetch questions' });
  }
});

// POST /api/questions - Create a new question
router.post('/', verifyAdmin, requireActiveSession, (req, res) => {
  try {
    const { title, type, options } = req.body;

    // Validation
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Title is required' });
    }
    if (!options || !Array.isArray(options) || options.length < 2) {
      return res.status(400).json({ error: 'At least 2 options are required' });
    }

    // Insert question
    const insertQuestion = db.prepare(`
      INSERT INTO questions (title, type)
      VALUES (?, ?)
    `);
    const questionResult = insertQuestion.run(title, type || null);
    const questionId = questionResult.lastInsertRowid;

    // Insert options
    const insertOption = db.prepare(`
      INSERT INTO options (question_id, label)
      VALUES (?, ?)
    `);

    const createdOptions = options.map(label => {
      const result = insertOption.run(questionId, label);
      return {
        id: result.lastInsertRowid,
        label
      };
    });

    // Return created question with options
    const question = db.prepare(`
      SELECT id, title, type, status, correct_option_id, created_at
      FROM questions
      WHERE id = ?
    `).get(questionId);

    const createdQuestion = {
      ...question,
      options: createdOptions.map(opt => ({ ...opt, submission_count: 0 })),
      total_pot: 0
    };

    // Emit Socket.IO event
    const io = req.app.get('io');
    io.emit('question:created', createdQuestion);

    res.status(201).json(createdQuestion);
  } catch (error) {
    console.error('Error creating question:', error);
    res.status(500).json({ error: 'Failed to create question' });
  }
});

// POST /api/questions/:id/submit - Submit a bet
router.post('/:id/submit', requireActiveSession, (req, res) => {
  try {
    const questionId = parseInt(req.params.id);
    const { player, option_id } = req.body;

    // Validation
    if (!player || !player.trim()) {
      return res.status(400).json({ error: 'Player name is required' });
    }

    const question = db.prepare(`
      SELECT id, status
      FROM questions
      WHERE id = ?
    `).get(questionId);

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    if (question.status !== 'open') {
      return res.status(400).json({ error: 'Question is not open for submissions' });
    }

    // Check if option belongs to this question
    const option = db.prepare(`
      SELECT id
      FROM options
      WHERE id = ? AND question_id = ?
    `).get(option_id, questionId);

    if (!option) {
      return res.status(400).json({ error: 'Invalid option for this question' });
    }

    // Check for duplicate submission
    const existing = db.prepare(`
      SELECT id
      FROM submissions
      WHERE question_id = ? AND player = ?
    `).get(questionId, player);

    if (existing) {
      return res.status(409).json({ error: 'You have already submitted a bet for this question' });
    }

    // Insert submission
    const insertSubmission = db.prepare(`
      INSERT INTO submissions (question_id, option_id, player, amount)
      VALUES (?, ?, ?, 100)
    `);
    const result = insertSubmission.run(questionId, option_id, player);

    const submission = db.prepare(`
      SELECT id, question_id, option_id, player, amount, created_at
      FROM submissions
      WHERE id = ?
    `).get(result.lastInsertRowid);

    // Get updated question data
    const updatedQuestion = getFullQuestion(questionId);

    // Emit Socket.IO event
    const io = req.app.get('io');
    io.emit('submission:new', updatedQuestion);

    res.status(201).json({
      success: true,
      submission
    });
  } catch (error) {
    console.error('Error submitting bet:', error);
    res.status(500).json({ error: 'Failed to submit bet' });
  }
});

// POST /api/questions/:id/close - Close question to new submissions
router.post('/:id/close', verifyAdmin, requireActiveSession, (req, res) => {
  try {
    const questionId = parseInt(req.params.id);

    const question = db.prepare(`
      SELECT id, status
      FROM questions
      WHERE id = ?
    `).get(questionId);

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    db.prepare(`
      UPDATE questions
      SET status = 'closed'
      WHERE id = ?
    `).run(questionId);

    const updatedQuestion = getFullQuestion(questionId);

    // Emit Socket.IO event
    const io = req.app.get('io');
    io.emit('question:closed', updatedQuestion);

    res.json(updatedQuestion);
  } catch (error) {
    console.error('Error closing question:', error);
    res.status(500).json({ error: 'Failed to close question' });
  }
});

// POST /api/questions/:id/settle - Settle question and distribute payouts
router.post('/:id/settle', verifyAdmin, requireActiveSession, (req, res) => {
  try {
    const questionId = parseInt(req.params.id);
    const { correct_option_id } = req.body;

    const question = db.prepare(`
      SELECT id, status
      FROM questions
      WHERE id = ?
    `).get(questionId);

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    if (question.status !== 'closed') {
      return res.status(400).json({ error: 'Question must be closed before settling' });
    }

    // Verify option belongs to this question
    const option = db.prepare(`
      SELECT id
      FROM options
      WHERE id = ? AND question_id = ?
    `).get(correct_option_id, questionId);

    if (!option) {
      return res.status(400).json({ error: 'Invalid option for this question' });
    }

    // Calculate total pot
    const potResult = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) as total_cents
      FROM submissions
      WHERE question_id = ?
    `).get(questionId);

    const total_pot_cents = potResult.total_cents;

    // Get all winners
    const winners = db.prepare(`
      SELECT id, player, amount
      FROM submissions
      WHERE question_id = ? AND option_id = ?
    `).all(questionId, correct_option_id);

    // Calculate and distribute payouts
    if (winners.length > 0) {
      const payout_each_cents = total_pot_cents / winners.length;

      const insertPayout = db.prepare(`
        INSERT INTO payouts (question_id, player, amount)
        VALUES (?, ?, ?)
      `);

      for (const winner of winners) {
        insertPayout.run(questionId, winner.player, payout_each_cents);
      }
    }

    // Update question status
    db.prepare(`
      UPDATE questions
      SET status = 'settled', correct_option_id = ?
      WHERE id = ?
    `).run(correct_option_id, questionId);

    // Get updated question with full data
    const settledQuestion = getFullQuestion(questionId);

    // Emit Socket.IO event
    const io = req.app.get('io');
    io.emit('question:settled', settledQuestion);

    res.json(settledQuestion);
  } catch (error) {
    console.error('Error settling question:', error);
    res.status(500).json({ error: 'Failed to settle question' });
  }
});

// DELETE /api/questions/:id - Delete question
router.delete('/:id', verifyAdmin, requireActiveSession, (req, res) => {
  try {
    const questionId = parseInt(req.params.id);

    const question = db.prepare(`
      SELECT id
      FROM questions
      WHERE id = ?
    `).get(questionId);

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    // Delete cascade (foreign key constraints should handle this if enabled)
    // But we'll do it manually to be safe
    db.prepare('DELETE FROM payouts WHERE question_id = ?').run(questionId);
    db.prepare('DELETE FROM submissions WHERE question_id = ?').run(questionId);
    db.prepare('DELETE FROM options WHERE question_id = ?').run(questionId);
    db.prepare('DELETE FROM questions WHERE id = ?').run(questionId);

    // Emit Socket.IO event
    const io = req.app.get('io');
    io.emit('question:deleted', { id: questionId });

    res.json({ success: true, message: 'Question deleted' });
  } catch (error) {
    console.error('Error deleting question:', error);
    res.status(500).json({ error: 'Failed to delete question' });
  }
});

module.exports = router;
