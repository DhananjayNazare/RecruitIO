const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const pool   = require('../db');
const { auth } = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  try {
    const { rows } = await pool.query(
      'SELECT * FROM users WHERE LOWER(email)=LOWER($1) AND active=TRUE', [email]
    );
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'No account found with that email.' });

    // Support plain-text demo passwords AND hashed passwords
    const valid = user.password.startsWith('$2')
      ? await bcrypt.compare(password, user.password)
      : password === user.password;

    if (!valid) return res.status(401).json({ error: 'Incorrect password — check and try again.' });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    await pool.query(
      `INSERT INTO audit_log(user_id,action,table_name,record_id,detail) VALUES($1,'LOGIN','users',$1,$2)`,
      [user.id, `${user.name} signed in`]
    );

    const { password: _, ...safeUser } = user;
    res.json({ token, user: safeUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// GET /api/auth/me
router.get('/me', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id,name,email,role,dept,title,avatar,active FROM users WHERE id=$1', [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// POST /api/auth/logout
router.post('/logout', auth, async (req, res) => {
  try {
    await pool.query(
      `INSERT INTO audit_log(user_id,action,table_name,record_id,detail) VALUES($1,'LOGOUT','users',$1,$2)`,
      [req.user.id, `${req.user.name} signed out`]
    );
    res.json({ ok: true });
  } catch {
    res.json({ ok: true });
  }
});

module.exports = router;
