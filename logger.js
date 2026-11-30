// logger.js - structured JSON logging with winston
// app.log      : every request and general events
// error.log    : server errors only
// security.log : authentication and attack-related events (used for monitoring)
const fs = require('fs');
const path = require('path');
const { createLogger, format, transports } = require('winston');

const logDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir);

const fileFormat = format.combine(format.timestamp(), format.json());
const consoleFormat = format.combine(format.colorize(), format.simple());

const logger = createLogger({
  level: 'info',
  format: fileFormat,
  transports: [
    new transports.File({ filename: path.join(logDir, 'app.log') }),
    new transports.File({ filename: path.join(logDir, 'error.log'), level: 'error' }),
    new transports.Console({ format: consoleFormat })
  ]
});

const securityLogger = createLogger({
  level: 'info',
  format: fileFormat,
  transports: [
    new transports.File({ filename: path.join(logDir, 'security.log') }),
    new transports.Console({ format: consoleFormat })
  ]
});

// Usage: securityEvent('warn', 'login_failed', { username, ip })
// Never pass passwords or session IDs in details.
function securityEvent(level, event, details = {}) {
  securityLogger.log(level, event, details);
}

module.exports = { logger, securityEvent };