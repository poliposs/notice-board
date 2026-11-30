const router = require('express').Router();
const db = require('../db/database');
const requireLogin = require('../middleware/requireLogin');

// SECURE: only the logged-in user's own record, only the columns needed, never the password
router.get('/profile', requireLogin, (req, res, next) => {
  db.get('SELECT username, email, created_at FROM users WHERE id = ?',
    [req.session.user.id], (err, profile) => {
      if (err) return next(err);
      if (!profile) return res.redirect('/login');
      res.render('profile', { title: 'My profile', profile });
    });
});

// SECURE: the /api/users route has been removed entirely

module.exports = router;