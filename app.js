// app.js - Community Notice Board (SECURE branch)
require('dotenv').config();

const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const path = require('path');
const db = require('./db/database');
const { logger } = require('./logger');
const monitorInput = require('./middleware/monitorInput');

const authRoutes    = require('./routes/auth');
const noticeRoutes  = require('./routes/notices');
const searchRoutes  = require('./routes/search');
const profileRoutes = require('./routes/profile');

// SECURE: refuse to start without a proper secret instead of falling back to a hardcoded one
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  console.error('SESSION_SECRET missing or too short - set it in .env');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// SECURE: security headers (CSP, X-Frame-Options, X-Content-Type-Options, removes X-Powered-By)
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      scriptSrc: ["'self'"],                  // only our own JS files, no inline scripts
      styleSrc: ["'self'"],                    // only our own CSS files, no inline styles
      upgradeInsecureRequests: isProduction ? [] : null
    }
  }
}));

// SECURE: limit request body size
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// SECURE: hardened session cookie
app.use(session({
  name: 'nb.sid',                     // don't advertise the default "connect.sid"
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,                   // JavaScript (and XSS) cannot read the cookie
    sameSite: 'strict',               // not sent on cross-site requests (CSRF protection)
    secure: isProduction,             // HTTPS-only in production
    maxAge: 30 * 60 * 1000            // 30-minute session
  }
}));

// Logging: one line per request (static files are served above, so they are skipped)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    logger.info('request', {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      ms: Date.now() - start,
      ip: req.ip,
      user: req.session && req.session.user ? req.session.user.username : null
    });
  });
  next();
});

// Monitoring: flag suspicious input
app.use(monitorInput);

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

app.get('/', (req, res, next) => {
  const sql = `
    SELECT notices.id, notices.title, notices.description, notices.category,
           notices.created_at, users.username
    FROM notices
    JOIN users ON notices.user_id = users.id
    ORDER BY notices.created_at DESC`;

  db.all(sql, [], (err, notices) => {
    if (err) return next(err);
    res.render('index', { title: 'Home', notices });
  });
});

app.use(authRoutes);
app.use(noticeRoutes);
app.use(searchRoutes);
app.use(profileRoutes);

app.use((req, res) => {
  res.status(404).render('error', { title: 'Not found', message: 'Page not found.' });
});

// SECURE: details go to error.log only; the user sees a generic message
app.use((err, req, res, next) => {
  logger.error('unhandled_error', {
    message: err.message,
    stack: err.stack,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip
  });
  res.status(500).render('error', { title: 'Error', message: 'Something went wrong. Please try again later.' });
});

app.listen(PORT, () => {
  logger.info(`Notice Board running at http://localhost:${PORT}`);
});