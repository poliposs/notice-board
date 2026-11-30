const router = require('express').Router();
const db = require('../db/database');
const requireLogin = require('../middleware/requireLogin');
const { securityEvent } = require('../logger');

const CATEGORIES = ['General', 'Lost & Found', 'For Sale', 'Events', 'Services'];

// SECURE: :id must be a positive whole number
router.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id)) {
    return res.status(404).render('error', { title: 'Not found', message: 'Notice not found.' });
  }
  next();
});

function validateNotice({ title, description, category }) {
  const errors = [];
  if (typeof title !== 'string' || title.trim().length < 1 || title.length > 100) {
    errors.push('Title must be 1-100 characters.');
  }
  if (typeof description !== 'string' || description.trim().length < 1 || description.length > 2000) {
    errors.push('Description must be 1-2000 characters.');
  }
  if (!CATEGORIES.includes(category)) {
    errors.push('Choose a valid category.');
  }
  return errors;
}

router.get('/notices/new', requireLogin, (req, res) => {
  res.render('notice-new', { title: 'Post a notice' });
});

router.post('/notices', requireLogin, (req, res, next) => {
  const errors = validateNotice(req.body);
  if (errors.length) {
    return res.status(400).render('notice-new', { title: 'Post a notice', error: errors.join(' ') });
  }

  const { title, description, category } = req.body;

  db.run('INSERT INTO notices (user_id, title, description, category) VALUES (?, ?, ?, ?)',
    [req.session.user.id, title.trim(), description.trim(), category], function (err) {
      if (err) return next(err);
      securityEvent('info', 'notice_created', { noticeId: this.lastID, user: req.session.user.username });
      res.redirect('/#msg=' + encodeURIComponent('Notice posted!'));
    });
});

router.get('/notices/:id', (req, res, next) => {
  const noticeSql = `
    SELECT notices.*, users.username
    FROM notices JOIN users ON notices.user_id = users.id
    WHERE notices.id = ?`;

  db.get(noticeSql, [req.params.id], (err, notice) => {
    if (err) return next(err);
    if (!notice) {
      return res.status(404).render('error', { title: 'Not found', message: 'Notice not found.' });
    }

    const commentSql = `
      SELECT comments.body, comments.created_at, users.username
      FROM comments JOIN users ON comments.user_id = users.id
      WHERE comments.notice_id = ?
      ORDER BY comments.created_at ASC`;

    db.all(commentSql, [notice.id], (err, comments) => {
      if (err) return next(err);
      res.render('notice', { title: notice.title, notice, comments });
    });
  });
});

router.post('/notices/:id/comments', requireLogin, (req, res, next) => {
  const body = req.body.body;
  if (typeof body !== 'string' || body.trim().length < 1 || body.length > 500) {
    return res.status(400).render('error', { title: 'Invalid comment', message: 'Comments must be 1-500 characters.' });
  }

  db.run('INSERT INTO comments (notice_id, user_id, body) VALUES (?, ?, ?)',
    [req.params.id, req.session.user.id, body.trim()], (err) => {
      if (err) {
        if (err.code === 'SQLITE_CONSTRAINT') {   // notice doesn't exist (foreign key)
          return res.status(404).render('error', { title: 'Not found', message: 'Notice not found.' });
        }
        return next(err);
      }
      res.redirect('/notices/' + req.params.id);
    });
});

module.exports = router;