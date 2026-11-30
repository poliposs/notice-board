// Shared helpers for the test files

async function login(page, username = 'alice', password = 'password123') {
  await page.goto('/login');
  await page.fill('#username', username);
  await page.fill('#password', password);
  await page.click('form.card button[type="submit"]');
}

// Records whether any alert()/confirm() popped up - used to detect XSS
function trackDialogs(page) {
  const state = { fired: false, messages: [] };
  page.on('dialog', async (dialog) => {
    state.fired = true;
    state.messages.push(dialog.message());
    await dialog.dismiss();
  });
  return state;
}

module.exports = { login, trackDialogs };