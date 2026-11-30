// Monitoring: flags requests that look like SQL injection or XSS attempts.
// It does NOT block them (parameterised queries and output encoding do that) -
// it records them so attacks can be spotted in security.log.
const { securityEvent } = require('../logger');

const SUSPICIOUS = [
  { type: 'xss',  pattern: /<\s*script/i },
  { type: 'xss',  pattern: /on\w+\s*=/i },
  { type: 'xss',  pattern: /javascript:/i },
  { type: 'sqli', pattern: /'\s*(or|and)\s+/i },
  { type: 'sqli', pattern: /union\s+select/i },
  { type: 'sqli', pattern: /'\s*--/ },
  { type: 'sqli', pattern: /;\s*drop\s+table/i }
];

const NEVER_LOG_VALUE = ['password'];

module.exports = function monitorInput(req, res, next) {
  const inputs = { ...req.query, ...(req.body || {}) };

  for (const [field, value] of Object.entries(inputs)) {
    if (typeof value !== 'string') continue;

    const hit = SUSPICIOUS.find(s => s.pattern.test(value));
    if (hit) {
      securityEvent('warn', 'suspicious_input', {
        type: hit.type,
        field,
        value: NEVER_LOG_VALUE.includes(field) ? '[redacted]' : value.slice(0, 200),
        path: req.path,
        method: req.method,
        ip: req.ip
      });
    }
  }
  next();
};