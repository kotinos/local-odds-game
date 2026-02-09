const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /api/leaderboard - Get player standings with full breakdown
//
// Returned fields per player:
//   total_bets        – count of all submissions
//   settled_bets      – submissions on questions with status = 'settled'
//   unsettled_bets    – submissions on questions with status in ('open','closed')
//   total_staked_all  – total_bets * $1.00
//   total_staked_settled – settled_bets * $1.00
//   total_won         – sum of payouts (dollars, fractional)
//   total_lost        – total_staked_settled - total_won (clamped to 0 minimum)
//   net               – total_won - total_staked_all
//   roi_settled       – (total_won - total_staked_settled) / total_staked_settled * 100 (%)
//
// Ranking:
//   1. net  descending
//   2. roi_settled  descending   (reward efficiency when net is tied)
//   3. total_won  descending     (more winnings = higher)
//   4. settled_bets  descending  (more action = higher)
//   5. player name  ascending    (alphabetical tiebreak)
router.get('/', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT
        s.player,
        COUNT(*)                                                       AS total_bets,
        SUM(CASE WHEN q.status = 'settled' THEN 1 ELSE 0 END)         AS settled_bets,
        SUM(CASE WHEN q.status IN ('open','closed') THEN 1 ELSE 0 END) AS unsettled_bets,
        COALESCE(p.won_cents, 0)                                       AS won_cents
      FROM submissions s
      JOIN questions q ON q.id = s.question_id
      LEFT JOIN (
        SELECT player, SUM(amount) AS won_cents
        FROM payouts
        GROUP BY player
      ) p ON p.player = s.player
      GROUP BY s.player
    `).all();

    const leaderboard = rows.map(r => {
      const total_staked_all     = r.total_bets    * 1.0;
      const total_staked_settled = r.settled_bets   * 1.0;
      const total_won            = r.won_cents / 100;
      // Clamp lost to 0 minimum (should never be negative unless data bug)
      const total_lost           = Math.max(0, total_staked_settled - total_won);
      const net                  = total_won - total_staked_all;
      const roi_settled          = total_staked_settled > 0
        ? ((total_won - total_staked_settled) / total_staked_settled) * 100
        : 0;

      return {
        player:              r.player,
        total_bets:          r.total_bets,
        settled_bets:        r.settled_bets,
        unsettled_bets:      r.unsettled_bets,
        total_staked_all,
        total_staked_settled,
        total_won,
        total_lost,
        net,
        roi_settled
      };
    });

    // Sort: net desc → roi desc → won desc → settled desc → name asc
    leaderboard.sort((a, b) =>
      b.net - a.net
      || b.roi_settled - a.roi_settled
      || b.total_won - a.total_won
      || b.settled_bets - a.settled_bets
      || a.player.localeCompare(b.player)
    );

    res.json(leaderboard);
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

module.exports = router;
