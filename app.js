/* My Moto Log - log page. Plain JavaScript, no libraries. All data stays in this browser. */
(function () {
  'use strict';

  var KEY = 'myMotoLog.v1';
  var DEFAULT_BIKE = '2022 KTM 85, small wheel';
  var S = window.MML_SCHEDULE;
  var TYPES = { service: 'Service', ride: 'Ride', part: 'Part' };
  var WRENCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L3 18l3 3 6.5-6.5a4 4 0 0 0 5.2-5.2l-2.4 2.4-2.1-.7-.7-2.1z"/></svg>';

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function r1(x) { return Math.round(x * 10) / 10; }
  function fmtH(x) { return r1(x).toFixed(1); }
  var money = (function () {
    try {
      var nf = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });
      return function (x) { return nf.format(x); };
    } catch (e) { return function (x) { return '$' + Number(x).toFixed(2); }; }
  })();
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function fmtDate(iso) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!p) return iso || '';
    var d = new Date(+p[1], +p[2] - 1, +p[3]);
    try { return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); }
    catch (e) { return iso; }
  }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }

  /* ---------- data ---------- */
  function blank() { return { version: 1, bike: DEFAULT_BIKE, entries: [], tipSeen: false }; }
  function cleanEntry(e) {
    if (!e || !TYPES[e.type] || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) return null;
    var o = {
      id: String(e.id || (Date.now() + '-' + Math.random().toString(36).slice(2, 8))),
      type: e.type,
      date: e.date,
      created: isNum(e.created) ? e.created : Date.now(),
      notes: String(e.notes || '').slice(0, 1000)
    };
    if (e.type !== 'part') {
      var h = Number(e.hours);
      if (!isFinite(h) || h < 0) return null;
      o.hours = r1(h);
    }
    if (e.type === 'service') {
      o.services = (Array.isArray(e.services) ? e.services : []).map(String).filter(function (id) {
        return S.services.some(function (s) { return s.id === id; });
      });
      o.other = String(e.other || '').slice(0, 120);
    }
    if (e.type === 'ride') o.where = String(e.where || '').slice(0, 120);
    if (e.type === 'part') {
      o.part = String(e.part || '').slice(0, 120);
      o.where = String(e.where || '').slice(0, 120);
      var c = Number(e.cost);
      o.cost = isFinite(c) && c >= 0 ? Math.round(c * 100) / 100 : 0;
    }
    return o;
  }
  function cleanLog(d) {
    if (!d || !Array.isArray(d.entries)) return null;
    var out = blank();
    out.bike = String(d.bike || DEFAULT_BIKE).slice(0, 60);
    out.entries = d.entries.map(cleanEntry).filter(Boolean);
    return out;
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        var d = cleanLog(parsed);
        if (d) { d.tipSeen = !!parsed.tipSeen; return d; }
      }
    } catch (e) { /* fall through to a blank log */ }
    return blank();
  }
  var state = load();
  var filter = 'all';
  var askedPersist = false;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast('Could not save on this phone.'); return false; }
    if (!askedPersist && navigator.storage && navigator.storage.persist) {
      askedPersist = true;
      try { navigator.storage.persist().catch(function () {}); } catch (e) { /* not supported */ }
    }
    return true;
  }

  /* ---------- the math ---------- */
  function latestReading() {
    var m = null;
    state.entries.forEach(function (e) { if (isNum(e.hours) && (m === null || e.hours > m)) m = e.hours; });
    return m;
  }
  /* highest reading logged before this entry (by date, then by when it was added) */
  function prevReading(date, created, skipId) {
    var m = null;
    state.entries.forEach(function (e) {
      if (!isNum(e.hours) || e.id === skipId) return;
      if (e.date < date || (e.date === date && e.created < created)) {
        if (m === null || e.hours > m) m = e.hours;
      }
    });
    return m;
  }
  function serviceStatus() {
    var now = latestReading();
    return S.services.map(function (sv) {
      var last = null;
      state.entries.forEach(function (e) {
        if (e.type !== 'service' || !isNum(e.hours)) return;
        var hit = (e.services || []).some(function (id) { return sv.covers.indexOf(id) >= 0; });
        if (hit && (last === null || e.hours > last)) last = e.hours;
      });
      var o = { sv: sv, last: last, dueAt: null, dueIn: null, state: 'none' };
      if (last !== null) {
        o.dueAt = r1(last + sv.hours);
        o.dueIn = r1(o.dueAt - now);
        o.state = o.dueIn < 0 ? 'over' : (o.dueIn === 0 ? 'now' : 'ok');
      }
      return o;
    });
  }
  function dueText(st) {
    if (st.state === 'none') return 'no record yet';
    if (st.state === 'over') return 'OVERDUE by ' + fmtH(-st.dueIn) + ' h';
    if (st.state === 'now') return 'due now';
    return 'due in ' + fmtH(st.dueIn) + ' h';
  }
  function totalSpent() {
    var cents = 0;
    state.entries.forEach(function (e) { if (e.type === 'part' && isNum(e.cost)) cents += Math.round(e.cost * 100); });
    return cents / 100;
  }

  /* ---------- drawing ---------- */
  function wrench() { var s = el('span', 'wr'); s.innerHTML = WRENCH; s.title = 'KTM: workshop job'; return s; }
  function itemLi(text, shop) {
    var li = el('li');
    li.appendChild(el('span', 'txt', text));
    if (shop) { li.appendChild(wrench()); li.appendChild(el('span', 'sr', ' (workshop job)')); }
    return li;
  }
  function serviceList(sv) {
    var wrap = el('div');
    var lower = S.services.filter(function (x) { return x.hours < sv.hours; }).pop();
    if (lower) wrap.appendChild(el('p', 'plus', 'Everything in the ' + lower.name + ', plus:'));
    S.groups.forEach(function (g, gi) {
      var items = S.items.filter(function (it) { return it.every === sv.hours && it.g === gi; });
      if (!items.length) return;
      wrap.appendChild(el('h3', null, g));
      var ul = el('ul', 'check');
      items.forEach(function (it) { ul.appendChild(itemLi(it.t, it.shop)); });
      wrap.appendChild(ul);
    });
    return wrap;
  }

  function renderTop() {
    $('bike').value = state.bike;
    var now = latestReading();
    $('meter').textContent = now === null ? '--' : fmtH(now) + ' h';
    $('spent').textContent = money(totalSpent());
    var list = serviceStatus().slice().sort(function (a, b) {
      if ((a.state === 'none') !== (b.state === 'none')) return a.state === 'none' ? 1 : -1;
      if (a.state === 'none') return a.sv.hours - b.sv.hours;
      return a.dueIn - b.dueIn || a.sv.hours - b.sv.hours;
    });
    var ol = $('next');
    ol.textContent = '';
    list.forEach(function (st) {
      var li = el('li', 's-' + st.state);
      li.appendChild(el('span', 'n', st.sv.name));
      li.appendChild(el('span', 'd', dueText(st)));
      ol.appendChild(li);
    });
  }

  function renderDue() {
    var box = $('due');
    var open = {};
    Array.prototype.forEach.call(box.querySelectorAll('details'), function (d) { open[d.dataset.id] = d.open; });
    box.textContent = '';
    serviceStatus().forEach(function (st) {
      var card = el('article', 'card due s-' + st.state);
      var head = el('div', 'duehead');
      head.appendChild(el('h3', null, st.sv.name));
      head.appendChild(el('span', 'badge', dueText(st)));
      card.appendChild(head);
      var dl = el('dl');
      [['Interval', 'every ' + st.sv.hours + ' h'],
       ['Last done at', st.last === null ? 'no record yet' : fmtH(st.last) + ' h'],
       ['Due at', st.dueAt === null ? '--' : fmtH(st.dueAt) + ' h']].forEach(function (row) {
        var d = el('div'); d.appendChild(el('dt', null, row[0])); d.appendChild(el('dd', null, row[1])); dl.appendChild(d);
      });
      card.appendChild(dl);
      var det = el('details'); det.dataset.id = st.sv.id; det.open = !!open[st.sv.id];
      var n = S.items.filter(function (it) { return it.every === st.sv.hours; }).length;
      var sum = el('summary', null, "KTM's checklist ");
      sum.appendChild(el('span', 'count', '(' + n + ')'));
      det.appendChild(sum);
      det.appendChild(serviceList(st.sv));
      card.appendChild(det);
      box.appendChild(card);
    });
  }

  function entryTitle(e) {
    if (e.type === 'service') {
      var names = S.services.filter(function (s) { return (e.services || []).indexOf(s.id) >= 0; })
        .map(function (s) { return s.name; });
      if (e.other) names.push(e.other);
      return names.join(' + ') || 'Service';
    }
    if (e.type === 'ride') return e.where || 'Ride';
    return e.part || 'Part';
  }
  function renderHistory() {
    var ul = $('hist');
    ul.textContent = '';
    var list = state.entries.filter(function (e) { return filter === 'all' || e.type === filter; })
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.created - a.created; });
    list.forEach(function (e) {
      var li = el('li');
      var b = el('button', 'row t-' + e.type);
      b.type = 'button';
      b.dataset.id = e.id;
      b.appendChild(el('span', 'tag', TYPES[e.type]));
      var mid = el('span', 'mid');
      mid.appendChild(el('span', 'ttl', entryTitle(e)));
      var meta = [fmtDate(e.date)];
      if (e.type === 'part' && e.where) meta.push(e.where);
      if (isNum(e.hours)) meta.push('at ' + fmtH(e.hours) + ' h');
      mid.appendChild(el('span', 'meta', meta.join(' · ')));
      if (e.notes) mid.appendChild(el('span', 'notes', e.notes));
      b.appendChild(mid);
      var side = '';
      if (e.type === 'part') side = money(e.cost || 0);
      if (e.type === 'ride') {
        var p = prevReading(e.date, e.created, e.id);
        if (p !== null) side = (e.hours - p >= 0 ? '+' : '') + fmtH(e.hours - p) + ' h';
      }
      b.appendChild(el('span', 'side', side));
      li.appendChild(b);
      ul.appendChild(li);
    });
    var empty = $('histEmpty');
    empty.hidden = list.length > 0;
    empty.textContent = state.entries.length ? 'Nothing of this kind yet.' : 'Nothing logged yet. Use the buttons below to add a service, a ride or a part.';
  }

  function renderRef() {
    var race = S.items.filter(function (it) { return it.race; });
    $('raceCount').textContent = '(' + race.length + ')';
    race.forEach(function (it) { $('race').appendChild(itemLi(it.t, it.shop)); });
    S.yearly.forEach(function (t) { $('yearly').appendChild(itemLi(t, true)); });
    S.fourYearly.forEach(function (t) { $('four').appendChild(itemLi(t, true)); });
    $('sand').textContent = S.sand;
    $('src').textContent = 'From the ' + S.source + '. Intervals can change; a dealer has the newest schedule.';
    Array.prototype.forEach.call(document.querySelectorAll('p .wr'), function (s) { s.innerHTML = WRENCH; });
  }
  function renderAll() { renderTop(); renderHistory(); renderDue(); }

  /* ---------- small helpers: toast and ask ---------- */
  var toastTimer;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }
  function openDialog(d) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  function closeDialog(d) { if (d.close) d.close(); else d.removeAttribute('open'); }
  function ask(msg, yesLabel) {
    return new Promise(function (resolve) {
      var d = $('ask');
      $('askMsg').textContent = msg;
      $('askYes').textContent = yesLabel;
      function done(v) {
        $('askYes').onclick = $('askNo').onclick = d.oncancel = null;
        closeDialog(d);
        resolve(v);
      }
      $('askYes').onclick = function () { done(true); };
      $('askNo').onclick = function () { done(false); };
      d.oncancel = function (ev) { ev.preventDefault(); done(false); };
      openDialog(d);
      $('askNo').focus();
    });
  }

  /* ---------- the add / edit sheet ---------- */
  var editing = null; /* {type, id} */
  function buildServiceTicks() {
    var box = $('fServices');
    S.services.forEach(function (sv) {
      var lab = el('label', 'tick');
      var cb = el('input'); cb.type = 'checkbox'; cb.value = sv.id; cb.name = 'svc';
      lab.appendChild(cb);
      lab.appendChild(el('span', null, sv.name));
      box.appendChild(lab);
    });
  }
  function showFor(type) {
    Array.prototype.forEach.call(document.querySelectorAll('#form [data-for]'), function (n) {
      n.hidden = n.dataset['for'].split(' ').indexOf(type) < 0;
    });
  }
  function hoursHint() {
    var hint = $('hoursHint');
    var v = $('fHours').value === '' ? NaN : Number($('fHours').value);
    var date = $('fDate').value || today();
    var created = editing && editing.created ? editing.created : Infinity;
    var p = prevReading(date, created, editing && editing.id);
    hint.className = 'hint';
    if (p === null) { hint.textContent = editing.type === 'ride' ? 'First reading in the log.' : ''; return; }
    if (!isFinite(v)) { hint.textContent = 'Last reading: ' + fmtH(p) + ' h'; return; }
    if (v < p) { hint.textContent = 'Lower than the last reading (' + fmtH(p) + ' h). Check the meter.'; hint.className = 'hint warn'; return; }
    hint.textContent = editing.type === 'ride'
      ? 'Hours since last reading: ' + fmtH(v - p) + ' h'
      : 'Last reading: ' + fmtH(p) + ' h';
  }
  function openSheet(type, entry) {
    editing = { type: type, id: entry ? entry.id : null, created: entry ? entry.created : null };
    showFor(type);
    $('sheetTitle').textContent = (entry ? 'Edit ' : 'Add ') + TYPES[type].toLowerCase();
    $('hoursLabel').textContent = type === 'ride' ? 'Hour-meter reading after the ride' : 'Hour-meter reading';
    $('whereLabel').textContent = type === 'part' ? 'Where bought' : 'Where';
    $('fDate').value = entry ? entry.date : today();
    $('fHours').value = entry && isNum(entry.hours) ? entry.hours : '';
    Array.prototype.forEach.call(document.querySelectorAll('#fServices input'), function (cb) {
      cb.checked = !!(entry && (entry.services || []).indexOf(cb.value) >= 0);
    });
    $('fOtherOn').checked = !!(entry && entry.other);
    $('fOther').value = entry && entry.other ? entry.other : '';
    $('fOther').hidden = !$('fOtherOn').checked;
    $('fPart').value = entry && entry.part ? entry.part : '';
    $('fWhere').value = entry && entry.where ? entry.where : '';
    $('fCost').value = entry && isNum(entry.cost) ? entry.cost.toFixed(2) : '';
    $('fNotes').value = entry ? entry.notes || '' : '';
    $('del').hidden = !entry;
    $('err').hidden = true;
    hoursHint();
    openDialog($('sheet'));
  }
  function fail(msg, field) {
    var e = $('err'); e.textContent = msg; e.hidden = false;
    if (field) field.focus();
    return null;
  }
  function readForm() {
    var type = editing.type;
    var date = $('fDate').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail('Pick a date.', $('fDate'));
    var o = { type: type, date: date, notes: $('fNotes').value.trim() };
    if (type !== 'part') {
      var raw = $('fHours').value.trim();
      var h = Number(raw);
      if (raw === '' || !isFinite(h) || h < 0) return fail('Enter the hour-meter reading.', $('fHours'));
      o.hours = h;
    }
    if (type === 'service') {
      o.services = Array.prototype.filter.call(document.querySelectorAll('#fServices input'), function (cb) { return cb.checked; })
        .map(function (cb) { return cb.value; });
      o.other = $('fOtherOn').checked ? $('fOther').value.trim() : '';
      if ($('fOtherOn').checked && !o.other) return fail('Say what else was done, or untick Other.', $('fOther'));
      if (!o.services.length && !o.other) return fail('Tick what was done.', null);
    }
    if (type === 'ride') o.where = $('fWhere').value.trim();
    if (type === 'part') {
      o.part = $('fPart').value.trim();
      if (!o.part) return fail('Enter the part.', $('fPart'));
      o.where = $('fWhere').value.trim();
      var cr = $('fCost').value.trim();
      var c = cr === '' ? 0 : Number(cr);
      if (!isFinite(c) || c < 0) return fail('Enter the cost as a number.', $('fCost'));
      o.cost = c;
    }
    return o;
  }

  /* ---------- back up and restore ---------- */
  function isIOS() {
    var ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  }
  function backupData() {
    return { app: 'My Moto Log', format: 1, exported: new Date().toISOString(), bike: state.bike, entries: state.entries };
  }
  function doBackup() {
    var name = 'my-moto-log-backup-' + today() + '.json';
    var text = JSON.stringify(backupData(), null, 2);
    try {
      if (isIOS() && window.File && navigator.canShare) {
        var file = new File([text], name, { type: 'application/json' });
        if (navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: 'My Moto Log backup' }).catch(function () {});
          return;
        }
      }
    } catch (e) { /* fall back to a plain download */ }
    var url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    var a = el('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('Backup saved: ' + name);
  }
  function doRestore(file) {
    var reader = new FileReader();
    reader.onerror = function () { toast('Could not read that file.'); };
    reader.onload = function () {
      var d = null;
      try { d = cleanLog(JSON.parse(String(reader.result))); } catch (e) { d = null; }
      if (!d) { toast('That file is not a My Moto Log backup.'); return; }
      var msg = 'Replace the log on this phone with this backup? The backup has ' + d.entries.length +
        (d.entries.length === 1 ? ' entry' : ' entries') + '. This phone has ' + state.entries.length +
        '. This cannot be undone.';
      ask(msg, 'Replace').then(function (yes) {
        if (!yes) return;
        d.tipSeen = state.tipSeen;
        state = d;
        if (save()) { renderAll(); toast('Log restored.'); }
      });
    };
    reader.readAsText(file);
  }

  /* ---------- wiring ---------- */
  buildServiceTicks();
  renderRef();
  renderAll();

  $('bike').addEventListener('change', function () {
    state.bike = this.value.trim() || DEFAULT_BIKE;
    this.value = state.bike;
    save();
  });
  $('bike').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') this.blur(); });

  document.querySelector('.add').addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-add]');
    if (b) openSheet(b.dataset.add, null);
  });
  document.querySelector('.chips').addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-f]');
    if (!b) return;
    filter = b.dataset.f;
    Array.prototype.forEach.call(this.querySelectorAll('button'), function (x) {
      x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
    });
    renderHistory();
  });
  $('hist').addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-id]');
    if (!b) return;
    var e = state.entries.filter(function (x) { return x.id === b.dataset.id; })[0];
    if (e) openSheet(e.type, e);
  });

  $('fHours').addEventListener('input', hoursHint);
  $('fDate').addEventListener('change', hoursHint);
  $('fOtherOn').addEventListener('change', function () {
    $('fOther').hidden = !this.checked;
    if (this.checked) $('fOther').focus();
  });
  $('cancel').addEventListener('click', function () { closeDialog($('sheet')); });
  $('form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var o = readForm();
    if (!o) return;
    if (editing.id) {
      var old = state.entries.filter(function (x) { return x.id === editing.id; })[0];
      o.id = old.id; o.created = old.created;
      var clean = cleanEntry(o);
      state.entries = state.entries.map(function (x) { return x.id === old.id ? clean : x; });
    } else {
      o.created = Date.now();
      state.entries.push(cleanEntry(o));
    }
    if (save()) {
      closeDialog($('sheet'));
      renderAll();
      toast(editing.id ? 'Saved.' : TYPES[editing.type] + ' added.');
    }
  });
  $('del').addEventListener('click', function () {
    var id = editing.id;
    ask('Delete this entry? This cannot be undone.', 'Delete').then(function (yes) {
      if (!yes) return;
      state.entries = state.entries.filter(function (x) { return x.id !== id; });
      if (save()) { closeDialog($('sheet')); renderAll(); toast('Deleted.'); }
    });
  });

  $('backup').addEventListener('click', doBackup);
  $('restore').addEventListener('click', function () { $('file').value = ''; $('file').click(); });
  $('file').addEventListener('change', function () {
    var f = this.files && this.files[0];
    this.value = '';   /* so picking the same file again still works */
    if (f) doRestore(f);
  });

  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (isIOS() && !standalone && !state.tipSeen) $('tip').hidden = false;
  $('tipOk').addEventListener('click', function () { state.tipSeen = true; save(); $('tip').hidden = true; });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
