const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyAdmin } = require('../middleware/auth');

// ── Helper: is the session ended? ────────────────────────────────────
function isSessionEnded() {
  const row = db.prepare('SELECT ended_at FROM sessions WHERE id = 1').get();
  return row && row.ended_at !== null;
}

// ── GET /api/session ─────────────────────────────────────────────────
// Returns session status
router.get('/', (req, res) => {
  try {
    const row = db.prepare('SELECT ended_at FROM sessions WHERE id = 1').get();
    res.json({
      ended: !!(row && row.ended_at),
      ended_at: row ? row.ended_at : null
    });
  } catch (error) {
    console.error('Error fetching session:', error);
    res.status(500).json({ error: 'Failed to fetch session status' });
  }
});

// ── POST /api/session/end ────────────────────────────────────────────
// Admin-only. Marks the session as ended. Warns if unsettled questions exist.
router.post('/end', verifyAdmin, (req, res) => {
  try {
    if (isSessionEnded()) {
      return res.status(400).json({ error: 'Session is already ended' });
    }

    const { force } = req.body || {};

    // Check for unsettled questions
    const unsettled = db.prepare(`
      SELECT COUNT(*) as count FROM questions WHERE status IN ('open', 'closed')
    `).get();

    if (unsettled.count > 0 && !force) {
      return res.status(409).json({
        error: 'unsettled_questions',
        unsettled_count: unsettled.count,
        message: `There are ${unsettled.count} unsettled question(s). Send { "force": true } to end anyway.`
      });
    }

    db.prepare(`UPDATE sessions SET ended_at = datetime('now') WHERE id = 1`).run();

    const row = db.prepare('SELECT ended_at FROM sessions WHERE id = 1').get();

    // Broadcast to all clients
    const io = req.app.get('io');
    io.emit('session:ended', { ended_at: row.ended_at });

    res.json({ success: true, ended_at: row.ended_at });
  } catch (error) {
    console.error('Error ending session:', error);
    res.status(500).json({ error: 'Failed to end session' });
  }
});

// ── POST /api/session/reopen ─────────────────────────────────────────
// Admin-only. Re-opens a finalized session (undo).
router.post('/reopen', verifyAdmin, (req, res) => {
  try {
    if (!isSessionEnded()) {
      return res.status(400).json({ error: 'Session is not ended' });
    }

    db.prepare(`UPDATE sessions SET ended_at = NULL WHERE id = 1`).run();

    const io = req.app.get('io');
    io.emit('session:reopened', {});

    res.json({ success: true });
  } catch (error) {
    console.error('Error reopening session:', error);
    res.status(500).json({ error: 'Failed to reopen session' });
  }
});

// ── GET /api/settleup ────────────────────────────────────────────────
// Computes net balances and minimized transfers (greedy matching).
// Works regardless of whether session is ended (preview vs finalized).
router.get('/settleup', (req, res) => {
  try {
    // Net balance per player: total_won - total_staked
    // total_staked = count of submissions * $1.00
    // total_won = sum of payouts
    const rows = db.prepare(`
      SELECT
        s.player,
        COUNT(*)                       AS total_bets,
        COALESCE(p.won_cents, 0)       AS won_cents
      FROM submissions s
      LEFT JOIN (
        SELECT player, SUM(amount) AS won_cents
        FROM payouts
        GROUP BY player
      ) p ON p.player = s.player
      GROUP BY s.player
    `).all();

    if (rows.length === 0) {
      return res.json({ balances: [], transfers: [], session_ended: isSessionEnded() });
    }

    // Compute net for each player (in dollars)
    const balances = rows.map(r => ({
      player: r.player,
      total_staked: r.total_bets * 1.0,
      total_won: r.won_cents / 100,
      net: (r.won_cents / 100) - (r.total_bets * 1.0)
    }));

    // Sort by net ascending (biggest debtor first)
    balances.sort((a, b) => a.net - b.net || a.player.localeCompare(b.player));

    // Greedy minimized transfer algorithm
    // Separate into debtors (net < 0) and creditors (net > 0)
    const debtors = balances
      .filter(b => b.net < -0.001)
      .map(b => ({ player: b.player, amount: -b.net })); // positive amount = owes this much

    const creditors = balances
      .filter(b => b.net > 0.001)
      .map(b => ({ player: b.player, amount: b.net })); // positive amount = is owed this much

    const transfers = [];
    let di = 0;
    let ci = 0;

    while (di < debtors.length && ci < creditors.length) {
      const transfer = Math.min(debtors[di].amount, creditors[ci].amount);
      if (transfer > 0.001) {
        transfers.push({
          from: debtors[di].player,
          to: creditors[ci].player,
          amount: Math.round(transfer * 100) / 100 // round to cents
        });
      }
      debtors[di].amount -= transfer;
      creditors[ci].amount -= transfer;

      if (debtors[di].amount < 0.001) di++;
      if (creditors[ci].amount < 0.001) ci++;
    }

    // Question stats
    const stats = db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'settled' THEN 1 ELSE 0 END) as settled,
        SUM(CASE WHEN status IN ('open','closed') THEN 1 ELSE 0 END) as unsettled
      FROM questions
    `).get();

    res.json({
      balances,
      transfers,
      session_ended: isSessionEnded(),
      session_ended_at: db.prepare('SELECT ended_at FROM sessions WHERE id = 1').get()?.ended_at || null,
      stats: {
        total_questions: stats.total,
        settled_questions: stats.settled,
        unsettled_questions: stats.unsettled
      }
    });
  } catch (error) {
    console.error('Error computing settle-up:', error);
    res.status(500).json({ error: 'Failed to compute settle-up' });
  }
});

// Export both the router and the helper for use in other route files
module.exports = router;
module.exports.isSessionEnded = isSessionEnded;
