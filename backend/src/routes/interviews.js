const router = require('express').Router();
const pool   = require('../db');
const { auth } = require('../middleware/auth');

router.get('/', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT i.*, c.name AS candidate_name, j.title AS job_title
       FROM interviews i
       LEFT JOIN candidates c ON c.id=i.candidate_id
       LEFT JOIN jobs j ON j.id=i.job_id
       ORDER BY i.date DESC, i.time ASC`
    );
    res.json(rows.map(r => ({
      id: r.id, candidateId: r.candidate_id, candidateName: r.candidate_name,
      jobId: r.job_id, jobTitle: r.job_title, type: r.type,
      date: r.date, time: r.time, duration: r.duration,
      interviewer: r.interviewer, interviewerId: r.interviewer_id,
      status: r.status, notes: r.notes, rating: r.rating,
      recommendation: r.recommendation, createdAt: r.created_at
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch interviews' });
  }
});

router.post('/', auth, async (req, res) => {
  const iv = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO interviews(id,candidate_id,job_id,type,date,time,duration,interviewer,interviewer_id,status,notes,rating,recommendation)
       VALUES(COALESCE($1,gen_random_uuid()::TEXT),$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT(id) DO UPDATE SET
         candidate_id=$2,job_id=$3,type=$4,date=$5,time=$6,duration=$7,
         interviewer=$8,interviewer_id=$9,status=$10,notes=$11,rating=$12,
         recommendation=$13,updated_at=NOW()
       RETURNING *`,
      [iv.id||null, iv.candidateId, iv.jobId||null, iv.type||'Technical Screen',
       iv.date||null, iv.time||null, iv.duration||'60',
       iv.interviewer||null, iv.interviewerId||null, iv.status||'Scheduled',
       iv.notes||null, iv.rating||null, iv.recommendation||null]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save interview' });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    await pool.query('DELETE FROM interviews WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete interview' });
  }
});

module.exports = router;
