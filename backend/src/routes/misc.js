const router = require('express').Router();
const pool   = require('../db');
const { auth } = require('../middleware/auth');

// ── Offers ───────────────────────────────────────────────────
router.get('/offers', auth, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT o.*, c.name AS candidate_name, j.title AS job_title
     FROM offers o
     LEFT JOIN candidates c ON c.id=o.candidate_id
     LEFT JOIN jobs j ON j.id=o.job_id
     ORDER BY o.created_at DESC`
  );
  res.json(rows.map(r => ({
    id: r.id, candidateId: r.candidate_id, candidateName: r.candidate_name,
    jobId: r.job_id, jobTitle: r.job_title, salary: r.salary,
    equity: r.equity, bonus: r.bonus, startDate: r.start_date,
    expiryDate: r.expiry_date, status: r.status, notes: r.notes,
    createdBy: r.created_by, createdAt: r.created_at
  })));
});

router.post('/offers', auth, async (req, res) => {
  const o = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO offers(id,candidate_id,job_id,salary,equity,bonus,start_date,expiry_date,status,notes,created_by)
       VALUES(COALESCE($1,gen_random_uuid()::TEXT),$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT(id) DO UPDATE SET
         candidate_id=$2,job_id=$3,salary=$4,equity=$5,bonus=$6,
         start_date=$7,expiry_date=$8,status=$9,notes=$10,updated_at=NOW()
       RETURNING *`,
      [o.id||null, o.candidateId, o.jobId||null, o.salary||null,
       o.equity||null, o.bonus||null, o.startDate||null, o.expiryDate||null,
       o.status||'Pending', o.notes||null, o.createdBy||null]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save offer' });
  }
});

router.delete('/offers/:id', auth, async (req, res) => {
  await pool.query('DELETE FROM offers WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

// ── Users ────────────────────────────────────────────────────
router.get('/users', auth, async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id,name,email,role,dept,title,avatar,active,created_at FROM users ORDER BY name'
  );
  res.json(rows.map(r => ({
    id: r.id, name: r.name, email: r.email, role: r.role,
    dept: r.dept, title: r.title, avatar: r.avatar,
    active: r.active, createdAt: r.created_at
  })));
});

router.post('/users', auth, async (req, res) => {
  const u = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO users(id,name,email,password,role,dept,title,avatar,active)
       VALUES(COALESCE($1,gen_random_uuid()::TEXT),$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT(id) DO UPDATE SET
         name=$2,email=$3,role=$5,dept=$6,title=$7,avatar=$8,active=$9,updated_at=NOW()
       RETURNING id,name,email,role,dept,title,avatar,active`,
      [u.id||null, u.name, u.email, u.password||'pass123',
       u.role, u.dept||null, u.title||null, u.avatar||null, u.active!==false]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save user' });
  }
});

router.delete('/users/:id', auth, async (req, res) => {
  await pool.query('DELETE FROM users WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

// ── Settings ─────────────────────────────────────────────────
router.get('/settings', auth, async (req, res) => {
  const { rows } = await pool.query('SELECT data FROM settings WHERE id=1');
  res.json(rows[0]?.data || {});
});

router.post('/settings', auth, async (req, res) => {
  const { rows } = await pool.query(
    `INSERT INTO settings(id,data) VALUES(1,$1)
     ON CONFLICT(id) DO UPDATE SET data=$1,updated_at=NOW()
     RETURNING data`,
    [JSON.stringify(req.body)]
  );
  res.json(rows[0].data);
});

// ── Communications ───────────────────────────────────────────
router.get('/comms', auth, async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM comms ORDER BY sent_at DESC LIMIT 500'
  );
  res.json(rows.map(r => ({
    id: r.id, type: r.type, to: r.to_address, subject: r.subject,
    body: r.body, candidateId: r.candidate_id, sentBy: r.sent_by,
    sentAt: r.sent_at, status: r.status, ...r.meta
  })));
});

router.post('/comms', auth, async (req, res) => {
  const c = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO comms(id,type,to_address,subject,body,candidate_id,sent_by,sent_at,status,meta)
       VALUES(COALESCE($1,gen_random_uuid()::TEXT),$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [c.id||null, c.type, c.to||null, c.subject||null, c.body||null,
       c.candidateId||null, req.user.id, c.sentAt||new Date().toISOString(),
       c.status||'delivered', JSON.stringify(c.meta||{})]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save comm' });
  }
});

// ── Audit Log ────────────────────────────────────────────────
router.get('/logs', auth, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT al.*, u.name AS user_name
     FROM audit_log al LEFT JOIN users u ON u.id=al.user_id
     ORDER BY al.created_at DESC LIMIT 200`
  );
  res.json(rows.map(r => ({
    id: r.id, userId: r.user_id, userName: r.user_name,
    action: r.action, table: r.table_name, recordId: r.record_id,
    detail: r.detail, createdAt: r.created_at
  })));
});

router.post('/logs', auth, async (req, res) => {
  const l = req.body;
  try {
    await pool.query(
      `INSERT INTO audit_log(user_id,action,table_name,record_id,detail)
       VALUES($1,$2,$3,$4,$5)`,
      [l.userId||req.user.id, l.action, l.table||null, l.recordId||null, l.detail||null]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to write log' });
  }
});

// ── Documents ────────────────────────────────────────────────
router.get('/documents', auth, async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM documents ORDER BY uploaded_at DESC'
  );
  res.json(rows.map(r => ({
    id: r.id, candidateId: r.candidate_id, name: r.name,
    type: r.type, size: r.size, status: r.status,
    notes: r.notes, uploadedAt: r.uploaded_at
  })));
});

router.post('/documents', auth, async (req, res) => {
  const d = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO documents(id,candidate_id,name,type,size,status,notes)
       VALUES(COALESCE($1,gen_random_uuid()::TEXT),$2,$3,$4,$5,$6,$7)
       ON CONFLICT(id) DO UPDATE SET
         name=$3,type=$4,size=$5,status=$6,notes=$7,updated_at=NOW()
       RETURNING *`,
      [d.id||null, d.candidateId, d.name, d.type||'other', d.size||0, d.status||'uploaded', d.notes||null]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save document' });
  }
});

router.delete('/documents/:id', auth, async (req, res) => {
  await pool.query('DELETE FROM documents WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

// ── Seed / Stats ─────────────────────────────────────────────
router.get('/seed/status', auth, async (req, res) => {
  const { rows } = await pool.query('SELECT COUNT(*) FROM users');
  res.json({ seeded: parseInt(rows[0].count) > 0 });
});

router.get('/stats', auth, async (req, res) => {
  const [u, j, c, iv, o, d, al] = await Promise.all([
    pool.query('SELECT COUNT(*) FROM users'),
    pool.query('SELECT COUNT(*) FROM jobs'),
    pool.query('SELECT COUNT(*) FROM candidates'),
    pool.query('SELECT COUNT(*) FROM interviews'),
    pool.query('SELECT COUNT(*) FROM offers'),
    pool.query('SELECT COUNT(*) FROM documents'),
    pool.query('SELECT COUNT(*) FROM audit_log'),
  ]);
  res.json({
    users: +u.rows[0].count, jobs: +j.rows[0].count,
    candidates: +c.rows[0].count, interviews: +iv.rows[0].count,
    offers: +o.rows[0].count, documents: +d.rows[0].count,
    auditLogs: +al.rows[0].count
  });
});

module.exports = router;
