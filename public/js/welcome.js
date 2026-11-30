// SECURE: textContent treats the value as plain text, never as HTML,
// so <img onerror=...> is displayed as text instead of running.
(function () {
  const hash = window.location.hash;
  if (!hash.startsWith('#msg=')) return;

  let msg;
  try {
    msg = decodeURIComponent(hash.substring(5));
  } catch (e) {
    return; // malformed URL encoding - ignore
  }

  const banner = document.getElementById('banner');
  banner.textContent = msg.slice(0, 100);
  banner.style.display = 'block';
})();