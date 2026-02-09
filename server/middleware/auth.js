const ADMIN_PIN = process.env.ADMIN_PIN || '1234';

// Middleware to verify admin PIN from header
function verifyAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'];
  
  if (!pin) {
    return res.status(401).json({ error: 'Admin PIN required' });
  }
  
  if (pin !== ADMIN_PIN) {
    return res.status(401).json({ error: 'Invalid admin PIN' });
  }
  
  next();
}

module.exports = { verifyAdmin };
