const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
const db = require('../db/database');
const { securityEvent } = require('../logger');

const SALT_ROUNDS = 12;
const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Used when the username doesn't exist, so the response takes the same time either way
// (prevents working out valid usernames from response timing)
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', SALT_ROUNDS);

// SECURE: max 5 login attempts per IP every 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    securityEvent('error', 'login_rate_limited', { ip: req.ip, username: req.body.username });
    res.status(429).render('login', {
      title: 'Log in',
      error: 'Too many login attempts. Please try again in 15 minutes.'
    });
  }
});

// SECURE: server-side validation (allow-list)
function validateRegistration({ username, email, password }) {
  const errors = [];
  if (typeof username !== 'string' || !USERNAME_RE.test(username)) {
    errors.push('Username must be 3-20 letters, numbers or underscores.');
  }
  if (typeof email !== 'string' || email.length > 254 || !EMAIL_RE.test(email)) {
    errors.push('Enter a valid email address.');
  }
  // bcrypt only uses the first 72 bytes, so cap it there
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    errors.push('Password must be between 8 and 72 characters.');
  }
  return errors;
}

router.get('/register', (req, res) => {
  res.render('register', { title: 'Register' });
});

router.post('/register', async (req, res, next) => {
  const errors = validateRegistration(req.body);
  if (errors.length) {
    return res.status(400).render('register', { title: 'Register', error: errors.join(' ') });
  }

  const { username, email, password } = req.body;

  try {
    // SECURE: salted bcrypt hash, never the plaintext password
    const hash = await bcrypt.hash(password, SALT_ROUNDS);

    db.run('INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
      [username, email.toLowerCase(), hash], (err) => {
        if (err) {
          if (err.code === 'SQLITE_CONSTRAINT') {
            // SECURE: generic message, doesn't say whether it was the username or the email
            return res.status(400).render('register', {
              title: 'Register', error: 'That username or email is already in use.'
            });
          }
          return next(err);
        }
        securityEvent('info', 'user_registered', { username, ip: req.ip });
        res.redirect('/login');
      });
  } catch (err) {
    next(err);
  }
});

router.get('/login', (req, res) => {
  res.render('login', { title: 'Log in' });
});

router.post('/login', loginLimiter, (req, res, next) => {
  const { username, password } = req.body;

  const fail = () => {
    securityEvent('warn', 'login_failed', { username: String(username).slice(0, 50), ip: req.ip });
    res.status(401).render('login', { title: 'Log in', error: 'Invalid username or password.' });
  };

  if (typeof username !== 'string' || typeof password !== 'string') return fail();

  // SECURE: parameterised query - input is treated as data, never as SQL
  db.get('SELECT id, username, password FROM users WHERE username = ?', [username], async (err, row) => {
    if (err) return next(err);

    try {
      const valid = await bcrypt.compare(password, row ? row.password : DUMMY_HASH);
      if (!row || !valid) return fail();

      // SECURE: new session ID on login (prevents session fixation)
      req.session.regenerate((err) => {
        if (err) return next(err);
        // SECURE: only store what's needed - no password, no email
        req.session.user = { id: row.id, username: row.username };
        securityEvent('info', 'login_success', { username: row.username, ip: req.ip });
        res.redirect('/');
      });
    } catch (e) {
      next(e);
    }
  });
});

// SECURE: logout is POST (a link or image on another site can't log you out)
router.post('/logout', (req, res) => {
  const username = req.session.user ? req.session.user.username : null;
  req.session.destroy(() => {
    securityEvent('info', 'logout', { username, ip: req.ip });
    res.clearCookie('nb.sid');
    res.redirect('/');
  });
});

module.exports = router;