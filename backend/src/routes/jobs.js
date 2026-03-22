const router = require('express').Router();
const pool   = require('../db');
const { auth } = require('../middleware/auth');

// GET /api/jobs
router.get('/', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT j.*, u.name AS manager_name
       FROM jobs j LEFT JOIN users u ON u.id=j.manager_id
       ORDER BY j.created_at DESC`
    );
    res.json(rows.map(r => ({
      id: r.id, title: r.title, dept: r.dept, location: r.location,
      type: r.type, status: r.status, salary: r.salary,
      description: r.description, requirements: r.requirements,
      applicants: r.applicants, posted: r.posted,
      managerId: r.manager_id, managerName: r.manager_name,
      createdAt: r.created_at
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// POST /api/jobs  (create or update)
router.post('/', auth, async (req, res) => {
  const j = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO jobs(id,title,dept,location,type,status,salary,description,requirements,applicants,posted,manager_id)
       VALUES(COALESCE($1,gen_random_uuid()::TEXT),$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT(id) DO UPDATE SET
         title=$2,dept=$3,location=$4,type=$5,status=$6,salary=$7,
         description=$8,requirements=$9,applicants=$10,posted=$11,manager_id=$12,
         updated_at=NOW()
       RETURNING *`,
      [j.id||null, j.title, j.dept, j.location, j.type, j.status,
       j.salary, j.description, j.requirements, j.applicants||0,
       j.posted||null, j.managerId||null]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save job' });
  }
});

// DELETE /api/jobs/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    await pool.query('DELETE FROM jobs WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete job' });
  }
});

module.exports = router;
