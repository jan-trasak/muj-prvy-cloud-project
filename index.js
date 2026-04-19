const http = require('http');
const { Firestore, FieldValue } = require('@google-cloud/firestore');

const db = new Firestore({ databaseId: 'my-database' });
const col = db.collection('reminders');
const PORT = process.env.PORT || 8080;

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>_Reminders_</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: linear-gradient(135deg, #f093fb 0%, #f5576c 25%, #4facfe 50%, #43e97b 75%, #fa709a 100%); background-attachment: fixed; min-height: 100vh; color: #222; }
    .container { max-width: 580px; margin: 48px auto; padding: 24px 24px 32px; background: rgba(255,255,255,0.85); backdrop-filter: blur(8px); border-radius: 16px; box-shadow: 0 8px 32px rgba(0,0,0,0.15); }
    h1 { font-size: 2rem; font-weight: 700; margin-bottom: 24px; }
    .add-form { display: flex; gap: 8px; margin-bottom: 20px; }
    .add-form input { flex: 1; padding: 11px 14px; border: 1px solid #ccc; border-radius: 8px; font-size: 1rem; background: white; }
    .add-form input:focus { outline: none; border-color: #888; }
    .add-form button { padding: 11px 22px; background: #222; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 1rem; font-weight: 600; transition: background 0.15s; }
    .add-form button:hover:not(:disabled) { background: #444; }
    .add-form button:disabled { background: #999; cursor: not-allowed; }
    .reminder { display: flex; align-items: center; gap: 12px; background: white; padding: 14px 16px; border-radius: 8px; margin-bottom: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.06); transition: opacity 0.15s; }
    .reminder.done .text { text-decoration: line-through; color: #aaa; }
    .text { flex: 1; font-size: 1rem; word-break: break-word; }
    .reminder input[type=checkbox] { width: 20px; height: 20px; cursor: pointer; accent-color: #4facfe; flex-shrink: 0; }
    .del { background: none; border: none; color: #bbb; cursor: pointer; font-size: 1.3rem; line-height: 1; padding: 4px 6px; border-radius: 4px; flex-shrink: 0; transition: color 0.15s, background 0.15s; }
    .del:hover { color: #e74c3c; background: #fff0f0; }
    .empty { text-align: center; color: #aaa; padding: 48px 0; font-size: 1rem; }
    .error { background: #ffeaea; color: #c0392b; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; font-size: 0.9rem; }
  </style>
</head>
<body>
  <div class="container">
    <h1>_Reminders_</h1>
    <div id="error" class="error" style="display:none"></div>
    <form class="add-form" id="form">
      <input id="inp" type="text" placeholder="Add a reminder..." required autocomplete="off">
      <button id="btn" type="submit">Add</button>
    </form>
    <div id="list"></div>
  </div>
  <script>
    function esc(s) { return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

    function showError(msg) {
      const el = document.getElementById('error');
      el.textContent = msg;
      el.style.display = 'block';
    }

    function clearError() {
      document.getElementById('error').style.display = 'none';
    }

    async function api(path, opts) {
      const res = await fetch(path, opts);
      if (!res.ok) {
        let msg = 'Server error ' + res.status;
        try { const j = await res.json(); if (j.error) msg += ': ' + j.error; } catch(_) {}
        throw new Error(msg);
      }
      return res.json();
    }

    async function load() {
      try {
        const items = await api('/api/reminders');
        const list = document.getElementById('list');
        if (!items.length) {
          list.innerHTML = '<p class="empty">No reminders yet.</p>';
          return;
        }
        list.innerHTML = items.map(r =>
          '<div class="reminder' + (r.done ? ' done' : '') + '" id="r' + r.id + '">' +
          '<input type="checkbox"' + (r.done ? ' checked' : '') + ' data-id="' + r.id + '" class="cb">' +
          '<span class="text">' + esc(r.text) + '</span>' +
          '<button class="del" data-id="' + r.id + '">&#x2715;</button>' +
          '</div>'
        ).join('');
        document.querySelectorAll('.cb').forEach(cb => {
          cb.addEventListener('change', function() { toggle(this.dataset.id, this.checked); });
        });
        document.querySelectorAll('.del').forEach(btn => {
          btn.addEventListener('click', function() { remove(this.dataset.id); });
        });
        clearError();
      } catch (e) {
        showError('Failed to load reminders: ' + e.message);
      }
    }

    document.getElementById('form').addEventListener('submit', async function(e) {
      e.preventDefault();
      const inp = document.getElementById('inp');
      const btn = document.getElementById('btn');
      const text = inp.value.trim();
      if (!text) return;
      btn.disabled = true;
      btn.textContent = 'Adding...';
      try {
        await api('/api/reminders', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({ text })
        });
        inp.value = '';
        await load();
      } catch (e) {
        showError('Failed to add reminder: ' + e.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Add';
      }
    });

    async function toggle(id, done) {
      try {
        await api('/api/reminders/' + id, {
          method: 'PATCH',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({ done })
        });
        await load();
      } catch (e) {
        showError('Failed to update reminder: ' + e.message);
      }
    }

    async function remove(id) {
      try {
        await api('/api/reminders/' + id, { method: 'DELETE' });
        await load();
      } catch (e) {
        showError('Failed to delete reminder: ' + e.message);
      }
    }

    load();
  </script>
</body>
</html>`;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => data += chunk);
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

async function handle(req, res) {
  const path = new URL(req.url, 'http://localhost').pathname;

  if (path === '/healthz' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true }));
  }

  if (path === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    return res.end(HTML);
  }

  if (path === '/api/reminders' && req.method === 'GET') {
    const snap = await col.orderBy('createdAt', 'asc').get();
    const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(items));
  }

  if (path === '/api/reminders' && req.method === 'POST') {
    const { text } = JSON.parse(await readBody(req));
    if (typeof text !== 'string' || !text.trim()) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'text is required and must be a non-empty string' }));
    }
    const ref = await col.add({ text: text.trim(), done: false, createdAt: FieldValue.serverTimestamp() });
    res.writeHead(201, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ id: ref.id }));
  }

  const m = path.match(/^\/api\/reminders\/([^/]+)$/);

  if (m && req.method === 'PATCH') {
    const data = JSON.parse(await readBody(req));
    if (!('done' in data) || typeof data.done !== 'boolean') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'only done field is allowed' }));
    }
    await col.doc(m[1]).update({ done: data.done });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true }));
  }

  if (m && req.method === 'DELETE') {
    await col.doc(m[1]).delete();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true }));
  }

  res.writeHead(404);
  res.end('Not found');
}

http.createServer(async (req, res) => {
  try {
    await handle(req, res);
  } catch (err) {
    console.error(JSON.stringify({
      severity: 'ERROR',
      message: err.message,
      stack: err.stack,
      timestamp: new Date().toISOString()
    }));
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
}).listen(PORT, () => console.log('Server running on port ' + PORT));
