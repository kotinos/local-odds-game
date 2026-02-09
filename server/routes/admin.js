const express = require('express');
const router = express.Router();

const ADMIN_PIN = process.env.ADMIN_PIN || '1234';

// POST /api/admin/verify - Verify admin PIN
router.post('/verify', (req, res) => {
  try {
    const { pin } = req.body;
    
    if (!pin) {
      return res.status(400).json({ error: 'PIN is required' });
    }

    const valid = pin === ADMIN_PIN;
    res.json({ valid });
  } catch (error) {
    console.error('Error verifying PIN:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
