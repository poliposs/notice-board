# Community Notice Board

A small community notice board web application built for the **Secure Application Programming** project (BSHCYB4). Users can register, log in, post notices, comment on notices, search, and view their profile.

The project contains a deliberately **vulnerable** version and a **secure** version of the same application, kept in separate Git branches, to compare insecure and secure coding practices.

> ⚠️ **Warning:** The `insecure` branch contains intentional vulnerabilities (SQL injection, reflected/stored/DOM-based XSS, sensitive data exposure). Run it **only on localhost** for learning and testing. Never deploy it or expose it to a network.

---

## Branches

| Branch | Purpose |
|---|---|
| `main` | Base project skeleton (database schema, layout, home page) and this configuration manual |
| `insecure` | Fully working application with deliberately introduced vulnerabilities |
| `secure` | The same application with every vulnerability mitigated, plus logging and monitoring |

## Technology stack

| Component | Technology |
|---|---|
| Runtime | Node.js |
| Web framework | Express |
| Templates | EJS |
| Database | SQLite3 |
| Sessions | express-session |
| Security (secure branch) | helmet, bcryptjs, express-rate-limit, dotenv |
| Logging (secure branch) | winston |
| Testing | Playwright (functional, security, non-functional), OWASP ZAP (DAST) |

---

## Prerequisites

- **Node.js 18 or later** (includes npm): https://nodejs.org
- **Git**: https://git-scm.com (or GitHub Desktop)
- Optional: **OWASP ZAP** for DAST scanning: https://www.zaproxy.org/download/
- Optional: **DB Browser for SQLite** to inspect the database: https://sqlitebrowser.org

Check your versions:

```bash
node -v
npm -v
git --version
```

---

## 1. Clone the repository

```bash
git clone https://github.com/poliposs/notice-board.git
cd notice-board
```

## 2. Choose a branch

```bash
git checkout insecure   # vulnerable version
# or
git checkout secure     # mitigated version
```

In GitHub Desktop, use **Current Branch** to switch.

## 3. Install dependencies

Run this after switching branches, because the two branches use different packages:

```bash
npm install
```

## 4. Configure environment variables (secure branch only)

The secure branch reads its session secret from a `.env` file, which is excluded from Git by `.gitignore`. The app refuses to start without it.

Copy the example file:

```bash
# Windows (Command Prompt)
copy .env.example .env

# macOS / Linux / Git Bash
cp .env.example .env
```

Generate a random secret and paste it into `.env` as `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`.env` should look like this:

```
SESSION_SECRET=<64-character random string>
NODE_ENV=development
PORT=3000
```

## 5. Create and seed the database

```bash
npm run seed
```

This creates `db/noticeboard.db` (excluded from Git) with sample users, notices and a comment. Run it again at any time to reset the database.

**Demo accounts**

| Username | Password (insecure branch) | Password (secure branch) |
|---|---|---|
| alice | password123 | password123 |
| bob | letmein | letmein123 |

On the secure branch, passwords must be at least 8 characters, so Bob's password differs.

## 6. Run the application

```bash
npm run dev     # development mode, restarts automatically on code changes (nodemon)
# or
npm start       # normal mode
```

Open **http://localhost:3000** in a browser.

---

## 7. Run the automated tests (Playwright)

First time only, install the test browsers:

```bash
npx playwright install
```

Stop any running dev server, then run:

```bash
npx playwright test
npx playwright show-report
```

Playwright starts its own freshly seeded server on port 3001.

| Test file | What it tests | `insecure` result | `secure` result |
|---|---|---|---|
| `tests/functional.spec.js` | Use cases UC1–UC7 | Pass | Pass |
| `tests/security.spec.js` | SQL injection, XSS, data exposure, cookies, headers, rate limiting | **13 fail** (vulnerabilities present) | Pass |
| `tests/nonfunctional.spec.js` | Performance, load, mobile layout, cross-browser (Chromium, Firefox, WebKit) | Pass | Pass |

---

## 8. Logging and monitoring (secure branch)

Logs are written to the `logs/` folder (excluded from Git):

| File | Contents |
|---|---|
| `logs/app.log` | Every request (method, URL, status, response time, IP, user) |
| `logs/error.log` | Server errors with stack traces (never shown to users) |
| `logs/security.log` | Logins, failed logins, registrations, rate-limit blocks, suspicious input (possible SQLi/XSS) |

Summarise security events by type and by IP address:

```bash
npm run security-report
```

---

## 9. DAST scanning with OWASP ZAP

1. Run the app on port 3000 (`npm start`).
2. In ZAP, choose **Manual Explore**, enter `http://localhost:3000` and launch a browser. Log in and visit every page.
3. Exclude `/logout` from the Spider and Scanner (right-click it in the Sites tree, then **Exclude from**).
4. Run **Spider**, **AJAX Spider**, then **Active Scan** on `http://localhost:3000`.
5. Choose **Report → Generate Report** to export the results.
6. Run `npm run seed` afterwards to remove the test data ZAP creates.

---

## Project structure

```
notice-board/
├── app.js                    # Express app setup, middleware, home route, error handling
├── logger.js                 # winston loggers (secure branch)
├── db/
│   ├── database.js           # SQLite connection and table creation
│   └── seed.js               # Resets the database with sample data
├── middleware/
│   ├── requireLogin.js       # Redirects anonymous users to /login
│   └── monitorInput.js       # Flags suspicious input (secure branch)
├── routes/
│   ├── auth.js               # Register, login, logout
│   ├── notices.js            # Create/view notices, comments
│   ├── search.js             # Notice search
│   └── profile.js            # Profile page
├── scripts/
│   └── security-report.js    # Security log summary (secure branch)
├── views/                    # EJS templates (+ partials/header.ejs, footer.ejs)
├── public/
│   ├── css/style.css
│   └── js/welcome.js         # Banner message read from the URL fragment
├── tests/                    # Playwright tests
├── playwright.config.js
├── .env.example              # Environment variable template (secure branch)
└── .gitignore
```

---

## Vulnerabilities and mitigations summary

| Vulnerability | Where (insecure branch) | Mitigation (secure branch) |
|---|---|---|
| SQL injection | Login and search queries built by string concatenation | Parameterised queries, input validation |
| Reflected XSS | Search term echoed unescaped (`<%- q %>`) | Output encoding (`<%= %>`), Content Security Policy |
| Stored XSS | Notice descriptions and comments rendered unescaped | Output encoding, Content Security Policy |
| DOM-based XSS | `welcome.js` writes the URL fragment with `innerHTML` | `textContent` instead of `innerHTML` |
| Sensitive data exposure | Plaintext passwords, unauthenticated `/api/users`, password on profile, stack traces and SQL in error pages, raw DB errors, cookie readable by JavaScript, hardcoded secret | bcrypt hashing, route removed, minimal session data, generic error messages, HttpOnly/SameSite cookie, secret in `.env`, helmet security headers |
| Brute force (additional) | Unlimited login attempts | Rate limiting (5 failed attempts per 15 minutes) |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `SESSION_SECRET missing or too short` | Create `.env` as described in step 4 (secure branch only) |
| `EADDRINUSE: address already in use :::3000` | Another server is running. Stop it (Ctrl+C) or set `PORT=3001` in `.env` |
| `Cannot find module ...` after switching branch | Run `npm install` again |
| `SQLITE_BUSY: database is locked` | Close DB Browser for SQLite, then retry |
| "Too many login attempts" | Wait 15 minutes or restart the server (the limit is stored in memory) |
| Playwright cannot find browsers | Run `npx playwright install` |
