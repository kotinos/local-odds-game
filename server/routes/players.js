const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /api/players/:player/bets - Detailed bet history for a single player
//
// Returns summary stats and per-bet breakdown.
// For unsettled bets: payout = 0, profit = null, is_correct = null.
// For settled bets: is_correct true/false, payout from payouts table, profit = payout - stake.
router.get('/:player/bets', (req, res) => {
  try {
    const player = decodeURIComponent(req.params.player);

    // Verify the player exists
    const exists = db.prepare(`SELECT 1 FROM submissions WHERE player = ? LIMIT 1`).get(player);
    if (!exists) {
      return res.status(404).json({ error: 'Player not found' });
    }

    // Fetch every bet this player has placed, joined with question + option + payout info
    const rows = db.prepare(`
      SELECT
        s.question_id,
        q.title       AS question_title,
        q.type        AS question_type,
        q.status      AS question_status,
        s.created_at,
        s.option_id   AS picked_option_id,
        picked.label  AS picked_option_label,
        q.correct_option_id,
        correct.label AS correct_option_label,
        COALESCE(p.payout_cents, 0) AS payout_cents
      FROM submissions s
      JOIN questions q       ON q.id = s.question_id
      JOIN options picked    ON picked.id = s.option_id
      LEFT JOIN options correct ON correct.id = q.correct_option_id
      LEFT JOIN (
        SELECT question_id, player, SUM(amount) AS payout_cents
        FROM payouts
        GROUP BY question_id, player
      ) p ON p.question_id = s.question_id AND p.player = s.player
      WHERE s.player = ?
      ORDER BY s.created_at DESC
    `).all(player);

    let settled_bets = 0;
    let unsettled_bets = 0;
    let total_won_cents = 0;

    const bets = rows.map(r => {
      const isSettled = r.question_status === 'settled';
      const stake = 1.00;

      if (isSettled) {
        settled_bets++;
      } else {
        unsettled_bets++;
      }

      const payout = isSettled ? r.payout_cents / 100 : 0;
      total_won_cents += r.payout_cents;

      return {
        question_id:          r.question_id,
        question_title:       r.question_title,
        question_type:        r.question_type,
        question_status:      r.question_status,
        created_at:           r.created_at,
        picked_option_id:     r.picked_option_id,
        picked_option_label:  r.picked_option_label,
        correct_option_id:    isSettled ? r.correct_option_id    : null,
        correct_option_label: isSettled ? r.correct_option_label : null,
        is_correct:           isSettled ? (r.picked_option_id === r.correct_option_id) : null,
        stake,
        payout:               isSettled ? payout : 0,
        profit:               isSettled ? payout - stake : null
      };
    });

    const total_bets       = rows.length;
    const total_staked_all = total_bets * 1.0;
    const total_staked_settled = settled_bets * 1.0;
    const total_won        = total_won_cents / 100;
    const total_lost       = Math.max(0, total_staked_settled - total_won);
    const net              = total_won - total_staked_all;

    res.json({
      player,
      summary: {
        total_bets,
        settled_bets,
        unsettled_bets,
        total_staked_all,
        total_staked_settled,
        total_won,
        total_lost,
        net
      },
      bets
    });
  } catch (error) {
    console.error('Error fetching player bets:', error);
    res.status(500).json({ error: 'Failed to fetch player bets' });
  }
});

module.exports = router;
