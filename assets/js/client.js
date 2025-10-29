const socket = io({
    path: '/hbd-webpage/socket.io'
});
    const messagesEl = document.getElementById('messages');
    const form = document.getElementById('form');
    const text = document.getElementById('text');
    const count = document.getElementById('count');
    const nameInput = document.getElementById('name');
    const infoStatus = document.getElementById('status');
    const errorEl = document.getElementById('error');

    function wordCount(s) {
      if (!s) return 0;
      return s.trim().split(/\s+/).filter(Boolean).length;
    }

    function addMessageToDOM(m) {
      const div = document.createElement('div');
      div.className = 'msg';
      div.innerHTML = `<div class="meta"> <div class="username">${escapeHtml(m.name || 'Anonymous')}</div> ${new Date(m.ts).toLocaleString()}</div><div class="text-message">${escapeHtml(m.text)}</div>`;
      messagesEl.appendChild(div);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function escapeHtml(s){
      return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    }

    socket.on('connect', () => { 
      infoStatus.textContent = 'connected';
      infoStatus.classList.remove('disconnected');
      infoStatus.classList.add('connected');
      errorEl.textContent = ''; 
    });
    socket.on('disconnect', () => { 
      infoStatus.textContent = 'disconnected';
      infoStatus.classList.remove('connected');
      infoStatus.classList.add('disconnected');
    });

    socket.on('init', (arr) => {
      messagesEl.innerHTML = '';
      arr.forEach(addMessageToDOM);
    });

    socket.on('newMessage', (m) => {
      addMessageToDOM(m);
    });

    socket.on('errorMsg', (msg) => {
      errorEl.textContent = msg;
      setTimeout(()=>{ if (errorEl.textContent === msg) errorEl.textContent = ''}, 4000);
    });

    text.addEventListener('input', () => {
      const w = wordCount(text.value);
      count.textContent = w;
      if (w > 19) {
        errorEl.textContent = `Too many words (${w}). Maximum is 19.`;
      } else {
        if (errorEl.textContent.startsWith('Too many words')) errorEl.textContent = '';
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const txt = text.value.trim();
      const name = nameInput.value.trim() || 'anon';
      const w = wordCount(txt);
      if (w === 0) return;
      if (w > 19) {
        errorEl.textContent = `Too many words (${w}). Maximum is 19.`;
        return;
      }
      socket.emit('postMessage', {name, txt});
      text.value = '';
      count.textContent = 0;
    });

    text.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        form.dispatchEvent(new Event('submit'));
      }
    });

(() => {
  const timerEl = document.getElementById('timer');
  if (!timerEl) return;
  const end = new Date(2025, 10, 5, 23, 59, 59).getTime();
  const sendBtn = document.getElementById('send');

  function pad(n) { return String(n).padStart(2, '0'); }

  function updateTimer() {
    const now = Date.now();
    if (now > end) {
      timerEl.style.display = 'block';
      timerEl.textContent = 'Event ended. Messages are closed. (╯︵╰,)';
      text.disabled = true;
      nameInput.disabled = true;
      sendBtn.disabled = true;
      return;
    }
    const diff = Math.max(0, end - now);
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    timerEl.style.display = 'block';
    timerEl.textContent = `Event ends in ${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }

  updateTimer();
  setInterval(updateTimer, 1000);
})();