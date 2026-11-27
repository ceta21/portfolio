/* Asistente del portfolio: botón flotante + panel de chat. Habla con /api/chat. */
(function () {
  'use strict';
  var D = window.DATA || {};
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SUGGEST = ['¿Qué estudia Gabriel?', '¿Qué proyectos ha hecho?', '¿Con qué tecnologías trabaja?', '¿Qué nivel de inglés tiene?'];
  var history = [];
  var busy = false;

  var root = document.createElement('div');
  root.className = 'ai';
  root.innerHTML =
    '<button class="ai__fab" type="button" aria-expanded="false" aria-controls="ai-panel" aria-label="Abrir el asistente">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>' +
      '<span>Pregúntame</span></button>' +
    '<section class="ai__panel" id="ai-panel" role="dialog" aria-label="Asistente de Gabriel" hidden>' +
      '<header class="ai__head"><div><b>Asistente de Gabriel</b><small class="mono">IA · solo responde sobre su perfil</small></div>' +
        '<button class="ai__x" type="button" aria-label="Cerrar">×</button></header>' +
      '<div class="ai__log" aria-live="polite"></div>' +
      '<div class="ai__sug"></div>' +
      '<form class="ai__form"><input class="ai__in" type="text" maxlength="500" autocomplete="off" placeholder="Escribe tu pregunta…" aria-label="Tu pregunta">' +
        '<button class="ai__send" type="submit" aria-label="Enviar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>' +
    '</section>';
  document.body.appendChild(root);

  var fab = root.querySelector('.ai__fab'), panel = root.querySelector('.ai__panel');
  var log = root.querySelector('.ai__log'), sug = root.querySelector('.ai__sug');
  var form = root.querySelector('.ai__form'), input = root.querySelector('.ai__in');

  function bubble(role, text) {
    var b = document.createElement('div');
    b.className = 'ai__msg ai__msg--' + role;
    b.textContent = text || '';
    log.appendChild(b);
    log.scrollTop = log.scrollHeight;
    return b;
  }

  function type(el, text) {
    if (reduce) { el.textContent = text; return Promise.resolve(); }
    return new Promise(function (done) {
      var i = 0, step = Math.max(1, Math.round(text.length / 120));
      (function tick() {
        i = Math.min(text.length, i + step);
        el.textContent = text.slice(0, i);
        log.scrollTop = log.scrollHeight;
        if (i < text.length) setTimeout(tick, 14); else done();
      })();
    });
  }

  function open(on) {
    panel.hidden = !on;
    root.classList.toggle('is-open', on);
    fab.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) {
      if (!log.children.length) {
        bubble('bot', '¡Hola! Soy el asistente de Gabriel. Pregúntame por su formación, cursos, experiencia, proyectos o competencias.');
        renderSug();
      }
      setTimeout(function () { input.focus(); }, 60);
    }
  }

  function renderSug() {
    sug.innerHTML = '';
    SUGGEST.forEach(function (q) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ai__chip'; b.textContent = q;
      b.addEventListener('click', function () { ask(q); });
      sug.appendChild(b);
    });
  }

  function ask(q) {
    q = (q || '').trim();
    if (!q || busy) return;
    busy = true;
    form.classList.add('is-busy');
    sug.innerHTML = '';
    input.value = '';
    bubble('user', q);
    history.push({ role: 'user', content: q });
    var wait = bubble('bot', '');
    wait.classList.add('is-typing');
    wait.innerHTML = '<i></i><i></i><i></i>';

    fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history.slice(-8) }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        wait.classList.remove('is-typing');
        if (x.ok && x.j.reply) {
          history.push({ role: 'assistant', content: x.j.reply });
          return type(wait, x.j.reply);
        }
        wait.classList.add('ai__msg--err');
        wait.textContent = (x.j.error || 'El asistente no está disponible ahora mismo.') + (x.j.code ? ' (código ' + x.j.code + ')' : '') + (x.j.email && (x.j.error || '').indexOf('@') < 0 ? ' Puedes escribir a Gabriel a ' + x.j.email + '.' : '');
        history.pop();
      })
      .catch(function () {
        wait.classList.remove('is-typing');
        wait.classList.add('ai__msg--err');
        wait.textContent = 'No he podido conectar. Puedes escribir a Gabriel a ' + (D.email || 'su email') + '.';
        history.pop();
      })
      .then(function () { busy = false; form.classList.remove('is-busy'); input.focus(); });
  }

  fab.addEventListener('click', function () { open(panel.hidden); });
  root.querySelector('.ai__x').addEventListener('click', function () { open(false); fab.focus(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { open(false); fab.focus(); } });
})();
