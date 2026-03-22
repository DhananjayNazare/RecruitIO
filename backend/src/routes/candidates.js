const router = require('express').Router();
const pool   = require('../db');
const { auth } = require('../middleware/auth');

// GET /api/candidates
router.get('/', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.*, j.title AS job_title
       FROM candidates c LEFT JOIN jobs j ON j.id=c.job_id
       ORDER BY c.created_at DESC`
    );
    res.json(rows.map(r => ({
      id: r.id, name: r.name, email: r.email, phone: r.phone,
      jobId: r.job_id, jobTitle: r.job_title,
      stage: r.stage, score: r.score, source: r.source,
      applied: r.applied, avatar: r.avatar,
      skills: r.skills || [],
      notes: r.notes, linkedin: r.linkedin,
      portfolio: r.portfolio, coverLetter: r.cover_letter,
      createdAt: r.created_at
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch candidates' });
  }
});

// POST /api/candidates  (create or update)
router.post('/', auth, async (req, res) => {
  const c = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO candidates(id,name,email,phone,job_id,stage,score,source,applied,avatar,skills,notes,linkedin,portfolio,cover_letter)
       VALUES(COALESCE($1,gen_random_uuid()::TEXT),$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       ON CONFLICT(id) DO UPDATE SET
         name=$2,email=$3,phone=$4,job_id=$5,stage=$6,score=$7,source=$8,
         applied=$9,avatar=$10,skills=$11,notes=$12,linkedin=$13,portfolio=$14,
         cover_letter=$15,updated_at=NOW()
       RETURNING *`,
      [c.id||null, c.name, c.email, c.phone||null,
       c.jobId||null, c.stage||'Applied', c.score||0, c.source||'Direct',
       c.applied||null, c.avatar||null,
       JSON.stringify(c.skills||[]),
       c.notes||null, c.linkedin||null, c.portfolio||null, c.coverLetter||null]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save candidate' });
  }
});

// DELETE /api/candidates/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    await pool.query('DELETE FROM candidates WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete candidate' });
  }
});

module.exports = router;
