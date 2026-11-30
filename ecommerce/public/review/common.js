// Shared helpers for the four review pages.
// Loaded before each page's own script.js.

// Escape user-written text before putting it in innerHTML (prevents XSS)
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text ?? '';
  return div.innerHTML;
}

function renderStars(rating) {
  return '★'.repeat(rating) + '☆'.repeat(5 - rating);
}

function formatDate(value) {
  return new Date(value).toLocaleString('en-SG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function showMessage(msg, type) {
  const el = document.getElementById('message');
  el.textContent = msg;
  el.className = `message ${type}`;
}

// Sends a request with the JWT. Returns { ok, data }; the message in data
// comes straight from the stored procedure's RAISE EXCEPTION when it fails.
async function apiRequest(url, method = 'GET', body) {
  const options = {
    method,
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
  };
  if (body) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const res = await fetch(url, options);
  const data = await res.json();
  // Token missing or expired (from middleware/jwtMiddleware.js) -> back to login
  if (res.status === 401 || data.message === 'Invalid or expired token.') {
    logout();
  }
  return { ok: res.ok, data };
}

// Redirects to login if not logged in, otherwise fills in the navbar name
function requireLogin() {
  if (!localStorage.getItem('token')) {
    window.location.href = '/auth/login';
    return false;
  }
  document.getElementById('navUsername').textContent = localStorage.getItem('username') || 'User';
  return true;
}

function logout() {
  localStorage.clear();
  window.location.href = '/auth/login';
}
