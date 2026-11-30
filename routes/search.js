const router = require('express').Router();
const db = require('../db/database');

router.get('/search', (req, res, next) => {
  // SECURE: must be a string, trimmed and capped at 100 characters
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';

  // SECURE: parameterised query - the % wildcards go in the value, not the SQL
  const sql = `
    SELECT notices.id, notices.title, notices.description, notices.category,
           notices.created_at, users.username
    FROM notices JOIN users ON notices.user_id = users.id
    WHERE notices.title LIKE ? OR notices.description LIKE ?
    ORDER BY notices.created_at DESC`;

  const term = `%${q}%`;

  db.all(sql, [term, term], (err, notices) => {
    if (err) return next(err);
    res.render('search', { title: 'Search', q, notices });
  });
});

module.exports = router;