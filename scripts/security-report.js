// Summarises logs/security.log - run with: npm run security-report
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'logs', 'security.log');
if (!fs.existsSync(file)) {
  console.log('No security log yet.');
  process.exit(0);
}

const byEvent = {};
const byIp = {};

for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  try {
    const e = JSON.parse(line);
    byEvent[e.message] = (byEvent[e.message] || 0) + 1;
    if (e.level !== 'info' && e.ip) byIp[e.ip] = (byIp[e.ip] || 0) + 1;
  } catch { /* skip malformed lines */ }
}

console.log('\nSecurity events by type:');
console.table(byEvent);
console.log('\nWarnings and errors by IP (possible attackers):');
console.table(byIp);