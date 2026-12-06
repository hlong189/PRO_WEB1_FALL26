(function () {
  var toggle = document.getElementById('chat-toggle'); var panel = document.getElementById('chat-panel');
  if (!toggle) return;
  var log = document.getElementById('chat-log'); var input = document.getElementById('chat-input');
  var send = document.getElementById('chat-send'); var conversationId = null;

  toggle.addEventListener('click', function () {
    var open = panel.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  });
  function add(kind, text, suggestions) {
    var d = document.createElement('div'); d.className = 'chat-msg ' + kind; d.textContent = text;   // textContent: chống XSS
    (suggestions || []).forEach(function (s) {
      var a = document.createElement('a'); a.href = s.url; a.textContent = s.label; a.className = 'd-block mt-1'; d.appendChild(a);
    });
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  }
  function csrf() { return fetch('/api/v1/csrf-token').then(function (r) { return r.json(); }).then(function (j) { return j.data.csrf_token; }); }
  function submit() {
    var text = input.value.trim(); if (!text) return;
    add('user', text); input.value = ''; send.disabled = true;
    csrf().then(function (t) {
      var body = { message: text }; if (conversationId) body.conversation_id = conversationId;
      return fetch('/api/v1/chatbot/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': t }, body: JSON.stringify(body) });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (j.success) { conversationId = j.data.conversation_id; add('bot', j.data.reply, j.data.suggestions); }
      else add('bot', j.message || 'Có lỗi xảy ra, bạn thử lại nhé.');
    }).catch(function () { add('bot', 'Không kết nối được máy chủ.'); })
      .finally(function () { send.disabled = false; input.focus(); });
  }
  send.addEventListener('click', submit);
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
})();
