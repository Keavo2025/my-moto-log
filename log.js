/* My Moto Log - log page. Plain JavaScript, no libraries. All data stays in this browser. */
(function () {
  'use strict';

  var FAM = window.MML_SETTINGS;
  /* the home-screen label on iPhone: this family's letters (Android reads it from manifest.webmanifest) */
  (function () { var m = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (m && FAM && FAM.letters) m.setAttribute('content', FAM.letters); })();
          /* this family's settings (settings.js) */
  var KEY = FAM.storageKey;
  /* THE BIKES. One bike (settings.js has bike / maker / schedule at the top, or a "bikes" list of one):
     no pill, and the saved log has the same shape it always had.
     More than one ("bikes" list): the pill shows, and each bike keeps its own log inside the one saved record. */
  var BIKES = Array.isArray(FAM.bikes) && FAM.bikes.length ? FAM.bikes
    : [{ id: '', pill: '', bike: FAM.bike, maker: FAM.maker, schedule: FAM.schedule }];
  var MULTI = BIKES.length > 1;
  var cur, DEFAULT_BIKE, MAKER, S;   /* the bike in use: its settings, default bike line, maker word and schedule */
  function useBike(b) { cur = b; DEFAULT_BIKE = b.bike; MAKER = b.maker; S = b.schedule; }
  function bikeById(id) { return BIKES.filter(function (b) { return b.id === id; })[0] || null; }
  useBike(BIKES[0]);
  var MAX_REMINDERS = 8;
  var TYPES = { service: 'Service', ride: 'Ride', part: 'Part', hours: 'Hours' };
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
  function blank() { return { version: 1, name: '', bike: DEFAULT_BIKE, intervals: {}, reminders: [], entries: [], tipSeen: false }; }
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
      if (e.reminder) { o.reminder = String(e.reminder).slice(0, 40); o.rname = String(e.rname || 'Reminder').slice(0, 40); }
      if (!o.services.length && !o.other && !o.reminder) return null;
    }
    if (e.type === 'ride') o.where = String(e.where || '').slice(0, 120);
    if (e.type === 'hours' && e.start) o.start = true;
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
    out.name = String(d.name || '').trim().slice(0, 30);
    out.bike = String(d.bike || DEFAULT_BIKE).slice(0, 60);
    /* this phone's own intervals: the same as the manual's or shorter, never longer */
    S.services.forEach(function (sv) {
      var v = d.intervals ? Number(d.intervals[sv.id]) : NaN;
      if (isFinite(v) && v >= 1 && v < sv.hours) out.intervals[sv.id] = r1(v);
    });
    /* this phone's own reminders */
    (Array.isArray(d.reminders) ? d.reminders : []).slice(0, MAX_REMINDERS).forEach(function (r) {
      var name = String((r && r.name) || '').trim().slice(0, 40), h = Number(r && r.hours);
      if (name && isFinite(h) && h >= 1 && h <= 1000) out.reminders.push({ id: String(r.id || ('r' + Date.now().toString(36) + out.reminders.length)).slice(0, 40), name: name, hours: r1(h) });
    });
    out.entries = d.entries.map(cleanEntry).filter(Boolean);
    var seenStart = false;   /* a log has at most one start */
    out.entries.forEach(function (e) { if (e.start) { if (seenStart) delete e.start; seenStart = true; } });
    return out;
  }
  /* ---- more than one bike: the saved record is {version: 2, name, tipSeen, current, bikes: {id: that bike's log}} ---- */
  function bikeLog(d) { return { bike: d.bike, intervals: d.intervals, reminders: d.reminders, entries: d.entries }; }
  function eachBike(fn) { var keep = cur; BIKES.forEach(function (b) { useBike(b); fn(b); }); useBike(keep); }
  function blankAll() {
    var out = { version: 2, name: '', tipSeen: false, current: BIKES[0].id, bikes: {} };
    eachBike(function (b) { out.bikes[b.id] = bikeLog(blank()); });
    return out;
  }
  /* checks a saved record or a backup that holds several bikes; null if it holds none of this copy's bikes */
  function cleanAll(raw) {
    if (!raw || !raw.bikes || typeof raw.bikes !== 'object') return null;
    var out = blankAll(), any = false;
    out.name = String(raw.name || '').trim().slice(0, 30);
    if (bikeById(String(raw.current))) out.current = String(raw.current);
    eachBike(function (b) {
      var d = cleanLog(raw.bikes[b.id]);     /* each bike is checked against its own schedule */
      if (d) { any = true; out.bikes[b.id] = bikeLog(d); }
    });
    return any ? out : null;
  }
  function load() {
    var parsed = null;
    try { var raw = localStorage.getItem(KEY); if (raw) parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    try {
      if (!MULTI) {
        var d = parsed ? cleanLog(parsed) : null;
        if (d) { d.tipSeen = !!parsed.tipSeen; return d; }
        return blank();
      }
      var all = parsed ? cleanAll(parsed) : null;
      if (!all && parsed && Array.isArray(parsed.entries)) {
        /* a log saved when this copy had one bike: it becomes the first bike's log, nothing is lost */
        var one = cleanLog(parsed);
        if (one) { all = blankAll(); all.name = one.name; all.bikes[BIKES[0].id] = bikeLog(one); }
      }
      if (all) { all.tipSeen = !!parsed.tipSeen; return all; }
    } catch (e) { /* fall through to a blank log */ }
    return MULTI ? blankAll() : blank();
  }
  /* root: what is saved on the phone. state: the log of the bike in use. With one bike they are the same thing. */
  var root = load();
  var state = root;
  if (MULTI) { useBike(bikeById(root.current) || BIKES[0]); state = root.bikes[cur.id]; }
  /* a saved message names the bike when there is more than one: "Saved to the <pill>." */
  function named(msg, prep) { return MULTI ? msg.replace(/\.$/, '') + ' ' + prep + ' the ' + cur.pill + '.' : msg; }
  var filter = 'all';
  var askedPersist = false;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(root)); }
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
  /* The START: the reading every service counts from.
     It is the "start" entry if the log has one, otherwise the first reading ever logged. */
  function startEntry() { return state.entries.filter(function (e) { return e.type === 'hours' && e.start; })[0] || null; }
  function firstReadingEntry() {
    var first = null;
    state.entries.forEach(function (e) {
      if (!isNum(e.hours)) return;
      if (!first || e.date < first.date || (e.date === first.date && e.created < first.created)) first = e;
    });
    return first;
  }
  function getStart() {
    var e = startEntry() || firstReadingEntry();
    return e ? e.hours : null;
  }
  function ownInterval(sv) {
    var v = state.intervals ? state.intervals[sv.id] : null;
    return isNum(v) && v >= 1 && v < sv.hours ? v : sv.hours;
  }
  /* one line per service, then one per reminder */
  function serviceStatus() {
    var now = latestReading();
    var start = getStart();
    var lines = S.services.map(function (sv) {
      return { key: sv.id, kind: 'service', name: sv.name, sv: sv, book: sv.hours, every: ownInterval(sv),
        hit: function (e) { return (e.services || []).some(function (id) { return sv.covers.indexOf(id) >= 0; }); } };
    }).concat((state.reminders || []).map(function (r) {
      return { key: 'r:' + r.id, kind: 'reminder', name: r.name, rem: r, book: null, every: r.hours,
        hit: function (e) { return e.reminder === r.id; } };
    }));
    return lines.map(function (o) {
      var last = null;
      state.entries.forEach(function (e) {
        if (e.type !== 'service' || !isNum(e.hours)) return;
        if (start !== null && e.hours < start) return;   /* before the start: kept in History, not counted */
        if (o.hit(e) && (last === null || e.hours > last)) last = e.hours;
      });
      o.last = last; o.start = start; o.fromStart = last === null && start !== null;
      o.dueAt = null; o.dueIn = null; o.state = 'none';
      var base = last !== null ? last : start;
      if (base !== null) {
        o.dueAt = r1(base + o.every);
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
  function wrench() { var s = el('span', 'wr'); s.innerHTML = WRENCH; s.title = MAKER + ': workshop job'; return s; }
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

  /* the title: a name typed on this phone wins; otherwise this family's own name from settings.js; otherwise 'My' */
  var FAMILY_NAME = String(FAM.name || '').trim().slice(0, 30);
  function shownName() { return root.name || FAMILY_NAME; }
  function titleText() { return shownName() ? shownName() + '’s Moto Log' : 'My Moto Log'; }
  function fitWho() {
    var inp = $('who'), m = fitWho.m;
    if (!m) { m = fitWho.m = el('span', 'measure'); document.querySelector('.title').appendChild(m); }
    m.textContent = inp.value || inp.placeholder;
    inp.style.width = Math.ceil(m.getBoundingClientRect().width) + 'px';
    $('titleRest').textContent = inp.value.trim() ? '’s Moto Log' : ' Moto Log';
  }
  function statusOf(key) { return serviceStatus().filter(function (st) { return st.key === key; })[0]; }
  function fmtEvery(h) { return 'every ' + (h === Math.round(h) ? String(h) : fmtH(h)) + ' h'; }
  function renderTop() {
    if (document.activeElement !== $('who')) $('who').value = shownName();
    fitWho();
    document.title = titleText();
    $('bike').value = state.bike;
    var now = latestReading();
    $('meter').textContent = now === null ? 'Tap to enter your hours' : fmtH(now) + ' h';
    $('meter').classList.toggle('empty', now === null);
    $('meter').setAttribute('aria-label', now === null ? 'Tap to enter your hours' : 'Hour meter ' + fmtH(now) + ' hours. Tap to update.');
    $('spent').textContent = money(totalSpent());
    var list = serviceStatus().slice().sort(function (a, b) {
      if ((a.state === 'none') !== (b.state === 'none')) return a.state === 'none' ? 1 : -1;
      if (a.state === 'none') return 0;                 /* keep the listed order */
      return a.dueIn - b.dueIn;
    });
    var ol = $('next');
    ol.textContent = '';
    list.forEach(function (st) {
      var li = el('li', 's-' + st.state);
      var b = el('button', 'line'); b.type = 'button'; b.dataset.due = st.key;
      var n = el('span', 'n', st.name);
      if (st.kind === 'service' && st.every < st.book) n.appendChild(el('span', 'own', 'yours: ' + fmtEvery(st.every)));
      if (st.kind === 'reminder') n.appendChild(el('span', 'own', 'your reminder'));
      b.appendChild(n);
      b.appendChild(el('span', 'd', dueText(st)));
      var ch = el('span', 'chev', '›'); ch.setAttribute('aria-hidden', 'true'); b.appendChild(ch);
      li.appendChild(b);
      ol.appendChild(li);
    });
  }

  /* one service: interval, last done at, due at, the maker's checklist */
  var dueOpen = null;
  function openDue(id) {
    var st = statusOf(id);
    if (!st) return;
    dueOpen = id;
    $('dueTitle').textContent = st.name;
    var badge = $('dueBadge'); badge.textContent = dueText(st); badge.className = 'badge s-' + st.state;
    var dl = $('dueDl'); dl.textContent = '';
    [['Interval', fmtEvery(st.every)],
     ['Last done at', st.last === null ? 'no record yet' : fmtH(st.last) + ' h'],
     ['Due at', st.dueAt === null ? '--' : fmtH(st.dueAt) + ' h']].forEach(function (row) {
      var d = el('div'); d.appendChild(el('dt', null, row[0])); d.appendChild(el('dd', null, row[1])); dl.appendChild(d);
    });
    var fs = $('dueStart');
    fs.hidden = !st.fromStart;
    if (st.fromStart) fs.textContent = 'Counting from your start at ' + fmtH(st.start) + ' h. Tap to change.';
    var isSvc = st.kind === 'service';
    $('dueLog').textContent = isSvc ? 'Log this service' : 'Log this';
    $('ivForm').hidden = !isSvc; $('dueMaker').hidden = !isSvc; $('dueRem').hidden = isSvc;
    $('ivErr').hidden = true;
    var box = $('dueList'); box.textContent = '';
    if (isSvc) {
      $('ivHours').value = st.every;
      $('ivHours').max = st.book;
      $('ivMaker').textContent = MAKER + '\u2019s manual: ' + fmtEvery(st.book) + '. Yours can be the same or shorter, never longer. Source: ' + S.source + '.';
      $('dueCount').textContent = '(' + S.items.filter(function (it) { return it.every === st.sv.hours; }).length + ')';
      box.appendChild(serviceList(st.sv));
    }
    openDialog($('dueSheet'));
    $('dueSheet').scrollTop = 0;
  }

  function entryTitle(e) {
    if (e.type === 'service') {
      var names = S.services.filter(function (s) { return (e.services || []).indexOf(s.id) >= 0; })
        .map(function (s) { return s.name; });
      if (e.reminder) names.push(e.rname || 'Reminder');
      if (e.other) names.push(e.other);
      return names.join(' + ') || 'Service';
    }
    if (e.type === 'ride') return e.where || 'Ride';
    if (e.type === 'hours') return e.start ? 'Start' : 'Hours updated';
    return e.part || 'Part';
  }
  function renderHistory() {
    var ul = $('hist');
    ul.textContent = '';
    var start = getStart();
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
      if (e.type === 'service' && start !== null && e.hours < start) meta.push('before your start');
      mid.appendChild(el('span', 'meta', meta.join(' · ')));
      if (e.notes) mid.appendChild(el('span', 'notes', e.notes));
      b.appendChild(mid);
      var side = '';
      if (e.type === 'part') side = money(e.cost || 0);
      if (e.type === 'ride' || (e.type === 'hours' && !e.start)) {
        var p = prevReading(e.date, e.created, e.id);
        if (p !== null) side = (e.hours - p >= 0 ? '+' : '') + fmtH(e.hours - p) + ' h';
      }
      b.appendChild(el('span', 'side', side));
      li.appendChild(b);
      ul.appendChild(li);
    });
    var empty = $('histEmpty');
    empty.hidden = list.length > 0;
    empty.textContent = state.entries.length ? 'Nothing of this kind yet.' : 'Nothing logged yet. Tap the hour meter to enter your hours, or use the buttons below.';
  }

  /* "A 40-hour service covers the 20 and the 10. A 20-hour service covers the 10." - built from this bike's schedule */
  function coversText() {
    var out = [];
    S.services.slice().sort(function (a, b) { return b.hours - a.hours; }).forEach(function (big) {
      var small = S.services.filter(function (x) { return x.hours < big.hours && x.covers.indexOf(big.id) >= 0; })
        .sort(function (a, b) { return b.hours - a.hours; }).map(function (x) { return x.hours; });
      if (small.length) out.push((/^(8|11|18)/.test(String(big.hours)) ? 'An ' : 'A ') + big.hours + '-hour service covers the ' + small.join(' and the ') + '.');
    });
    return out.join(' ');
  }
  function renderRef() {
    ['race', 'yearly', 'four'].forEach(function (id) { $(id).textContent = ''; });
    var race = S.items.filter(function (it) { return it.race; });
    $('raceCount').textContent = '(' + race.length + ')';
    $('raceCard').hidden = !race.length;      /* a manual with no "after every race" marks shows no such list */
    race.forEach(function (it) { $('race').appendChild(itemLi(it.t, it.shop)); });
    S.yearly.forEach(function (t) { $('yearly').appendChild(itemLi(t, true)); });
    S.fourYearly.forEach(function (t) { $('four').appendChild(itemLi(t, true)); });
    $('sand').textContent = S.sand || '';
    $('sand').hidden = !S.sand;
    $('src').textContent = 'From the ' + S.source + '. Intervals can change; a dealer has the newest schedule.';
    Array.prototype.forEach.call(document.querySelectorAll('p .wr'), function (n) { n.innerHTML = WRENCH; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-maker]'), function (n) {
      if (!n.dataset.tpl) n.dataset.tpl = n.textContent;
      n.textContent = n.dataset.tpl.replace('{maker}', MAKER).replace('{covers}', coversText());
    });
  }
  /* ---------- the bike pill ---------- */
  function renderPill() {
    var box = $('pill');
    box.hidden = !MULTI;
    box.parentNode.classList.toggle('has-pill', MULTI);
    if (!MULTI) return;
    if (!box.firstChild) BIKES.forEach(function (b) {
      var bt = el('button', null, b.pill); bt.type = 'button'; bt.dataset.bike = b.id;
      box.appendChild(bt);
    });
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (bt) {
      var on = bt.dataset.bike === cur.id;
      bt.setAttribute('aria-pressed', on ? 'true' : 'false');
      bt.setAttribute('aria-label', 'The ' + bt.textContent + (on ? ', in use' : ', switch to it'));
    });
  }
  function switchBike(id) {
    var b = bikeById(id);
    if (!MULTI || !b || b === cur) return;
    /* nothing half-typed is carried across: every sheet is closed, and each one is filled afresh when it opens */
    Array.prototype.forEach.call(document.querySelectorAll('dialog[open]'), function (d) { closeDialog(d); });
    editing = null; hmode = null; hentry = null; remEditing = null; dueOpen = null;
    useBike(b);
    root.current = b.id;
    state = root.bikes[b.id];
    save();
    renderPill(); renderRef(); buildServiceTicks(); renderAll();
    toast('Now on the ' + b.pill + '.');
  }
  function renderAll() { renderTop(); renderHistory(); renderReminders(); }

  /* ---------- small helpers: toast and ask ---------- */
  var toastTimer;
  function toast(msg) {
    var t = $('toast');
    var open = document.querySelectorAll('dialog[open]');
    (open.length ? open[open.length - 1] : document.body).appendChild(t);   /* stay above an open sheet */
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }
  function openDialog(d) { if (d.open) return; if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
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
    box.textContent = '';
    S.services.map(function (sv) { return [sv.id, sv.name]; })
      .concat((state.reminders || []).map(function (r) { return ['r:' + r.id, r.name]; }))
      .concat([['other', 'Other']]).forEach(function (o) {
        var lab = el('label', 'tick');
        var rb = el('input'); rb.type = 'radio'; rb.name = 'svc'; rb.value = o[0];
        lab.appendChild(rb);
        lab.appendChild(el('span', null, o[1]));
        box.appendChild(lab);
      });
  }
  function pickedService() {
    var r = document.querySelector('#fServices input:checked');
    return r ? r.value : '';
  }
  function showOther() { $('fOther').hidden = pickedService() !== 'other'; }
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
  function openSheet(type, entry, pick) {
    editing = { type: type, id: entry ? entry.id : null, created: entry ? entry.created : null };
    showFor(type);
    $('sheetTitle').textContent = (entry ? 'Edit ' : 'Add ') + TYPES[type].toLowerCase() + (MULTI ? ' \u00b7 the ' + cur.pill : '');
    $('hoursLabel').textContent = type === 'ride' ? 'Hour-meter reading after the ride' : 'Hour-meter reading';
    $('whereLabel').textContent = type === 'part' ? 'Where bought' : 'Where';
    $('fDate').value = entry ? entry.date : today();
    $('fHours').value = entry && isNum(entry.hours) ? entry.hours : '';
    buildServiceTicks();
    var want = pick || '';
    if (entry && type === 'service' && entry.reminder) {
      /* a reminder that was removed since: keep its name as words under Other */
      var still = (state.reminders || []).some(function (r) { return r.id === entry.reminder; });
      want = still ? 'r:' + entry.reminder : 'other';
    } else if (entry && type === 'service') {
      /* an older entry may hold more than one service: the biggest one covers the rest */
      want = (entry.services || []).slice().sort(function (a, b) { return b - a; })[0] || (entry.other ? 'other' : '');
    }
    Array.prototype.forEach.call(document.querySelectorAll('#fServices input'), function (rb) { rb.checked = rb.value === want; });
    $('fOther').value = entry && want === 'other' ? (entry.other || entry.rname || '') : '';
    showOther();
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
      var pick = pickedService();
      if (!pick) return fail('Pick which service was done.', null);
      var rem = pick.indexOf('r:') === 0 ? (state.reminders || []).filter(function (r) { return 'r:' + r.id === pick; })[0] : null;
      o.services = pick === 'other' || rem ? [] : [pick];
      o.other = pick === 'other' ? $('fOther').value.trim() : '';
      if (rem) { o.reminder = rem.id; o.rname = rem.name; }
      if (pick === 'other' && !o.other) return fail('Say what was done.', $('fOther'));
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

  /* ---------- the hour meter: type the current reading; the first one is the start ---------- */
  var hmode = null, hentry = null;
  function openHours(mode, entry) {
    hmode = mode; hentry = entry || null;
    var last = latestReading(), start = getStart();
    var T = { first: 'Enter your hours', update: 'Update hours', start: 'Change your start', edit: 'Edit hours' };
    $('hTitle').textContent = T[mode] + (MULTI ? ' \u00b7 the ' + cur.pill : '');
    $('hLabel').textContent = mode === 'start' ? 'Start reading' : 'Hour-meter reading';
    $('hReading').value = mode === 'start' ? (start === null ? '' : start) : (mode === 'edit' ? entry.hours : '');
    $('hHint').textContent = mode === 'first' ? 'Read it from the bike\u2019s hour meter. Every service counts from here, so nothing is overdue on day one.'
      : mode === 'update' ? 'Last reading: ' + fmtH(last) + ' h'
      : mode === 'start' ? 'Every service counts from this reading until it is logged.'
      : '';
    var cs = $('hChangeStart');
    cs.hidden = mode !== 'update' || start === null;
    if (!cs.hidden) cs.textContent = 'Your start: ' + fmtH(start) + ' h. Change it';
    $('hDel').hidden = mode !== 'edit';
    $('hErr').hidden = true;
    openDialog($('hoursSheet'));
    $('hReading').focus();
  }
  function hfail(msg) { var e = $('hErr'); e.textContent = msg; e.hidden = false; $('hReading').focus(); }
  function saveHours() {
    var raw = $('hReading').value.trim(), v = Number(raw);
    if (raw === '' || !isFinite(v) || v < 0) return hfail('Enter the reading from the hour meter.');
    v = r1(v);
    var msg = named('Hours updated.', 'on');
    if (hmode === 'first') {
      state.entries.push(cleanEntry({ type: 'hours', start: true, date: today(), hours: v, created: Date.now() }));
      msg = named('Start set at ' + fmtH(v) + ' h.', 'on');
    } else if (hmode === 'update') {
      var last = latestReading();
      if (v < last) return hfail('The meter cannot go backwards. The last reading was ' + fmtH(last) + ' h.');
      if (v === last) { closeDialog($('hoursSheet')); toast('Hours unchanged.'); return; }
      state.entries.push(cleanEntry({ type: 'hours', date: today(), hours: v, created: Date.now() }));
    } else if (hmode === 'start') {
      var se = startEntry();
      if (se) se.hours = v;
      else {
        var first = firstReadingEntry();   /* place the start just before the first reading in the log */
        state.entries.push(cleanEntry({ type: 'hours', start: true, date: first ? first.date : today(), hours: v, created: first ? first.created - 1 : Date.now() }));
      }
      msg = named('Start set at ' + fmtH(v) + ' h.', 'on');
    } else {
      var p = prevReading(hentry.date, hentry.created, hentry.id);
      if (p !== null && v < p) return hfail('The meter cannot go backwards. The reading before this one was ' + fmtH(p) + ' h.');
      hentry.hours = v;
    }
    if (save()) { closeDialog($('hoursSheet')); if (dueOpen && $('dueSheet').open) openDue(dueOpen); renderAll(); toast(msg); }
  }

  /* ---------- this phone's own intervals and reminders ---------- */
  function saveInterval() {
    var st = statusOf(dueOpen);
    if (!st || st.kind !== 'service') return;
    var raw = $('ivHours').value.trim(), v = Number(raw), e = $('ivErr');
    function bad(msg) { e.textContent = msg; e.hidden = false; $('ivHours').focus(); }
    if (raw === '' || !isFinite(v) || v < 1) return bad('Enter a number of hours, 1 or more.');
    v = r1(v);
    if (v > st.book) return bad(MAKER + '\u2019s manual says ' + fmtEvery(st.book) + '. Yours can be the same or shorter, not longer.');
    if (!state.intervals) state.intervals = {};
    if (v === st.book) delete state.intervals[st.key]; else state.intervals[st.key] = v;
    if (save()) { renderAll(); openDue(dueOpen); toast(named(v === st.book ? 'Back to ' + MAKER + '\u2019s ' + fmtEvery(st.book) + '.' : 'Now ' + fmtEvery(v) + ' on this phone.', 'for')); }
  }
  var remEditing = null;
  function renderReminders() {
    var ul = $('remList'); ul.textContent = '';
    (state.reminders || []).forEach(function (r) {
      var li = el('li'); var b = el('button', 'remrow'); b.type = 'button'; b.dataset.rem = r.id;
      b.appendChild(el('span', 'txt', r.name)); b.appendChild(el('span', 'side', fmtEvery(r.hours)));
      li.appendChild(b); ul.appendChild(li);
    });
    $('remAdd').hidden = (state.reminders || []).length >= MAX_REMINDERS;
  }
  function openReminder(id) {
    var r = id ? (state.reminders || []).filter(function (x) { return x.id === id; })[0] : null;
    remEditing = r ? r.id : null;
    $('remTitle').textContent = r ? 'Edit reminder' : 'Add a reminder';
    $('remName').value = r ? r.name : '';
    $('remHours').value = r ? r.hours : '';
    $('remDel').hidden = !r;
    $('remErr').hidden = true;
    openDialog($('remSheet'));
  }
  function saveReminder() {
    var name = $('remName').value.trim().slice(0, 40), raw = $('remHours').value.trim(), h = Number(raw), e = $('remErr');
    function bad(msg, f) { e.textContent = msg; e.hidden = false; f.focus(); }
    if (!name) return bad('Give it a name, for example \u201cTop end\u201d.', $('remName'));
    if (raw === '' || !isFinite(h) || h < 1 || h > 1000) return bad('Enter how many hours between, 1 or more.', $('remHours'));
    if (!state.reminders) state.reminders = [];
    if (remEditing) {
      state.reminders.forEach(function (r) { if (r.id === remEditing) { r.name = name; r.hours = r1(h); } });
      state.entries.forEach(function (en) { if (en.reminder === remEditing) en.rname = name; });   /* History follows the new name */
    } else {
      state.reminders.push({ id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name, hours: r1(h) });
    }
    if (save()) { closeDialog($('remSheet')); if ($('dueSheet').open) openDue(dueOpen); renderAll(); toast(remEditing ? named('Reminder saved.', 'on') : named('Reminder added.', 'to')); }
  }
  function removeReminder() {
    var id = remEditing;
    ask('Remove this reminder? What you already logged for it stays in History.', 'Remove').then(function (yes) {
      if (!yes) return;
      state.reminders = state.reminders.filter(function (r) { return r.id !== id; });
      if (save()) { closeDialog($('remSheet')); if ($('dueSheet').open) closeDialog($('dueSheet')); renderAll(); toast(named('Reminder removed.', 'from')); }
    });
  }

  /* ---------- back up and restore ---------- */
  function isIOS() {
    var ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  }
  function backupData() {
    if (!MULTI) return { app: 'My Moto Log', family: FAM.family, format: 1, exported: new Date().toISOString(), name: state.name, bike: state.bike, intervals: state.intervals || {}, reminders: state.reminders || [], entries: state.entries };
    /* one file holds every bike */
    var out = { app: 'My Moto Log', family: FAM.family, format: 2, exported: new Date().toISOString(), name: root.name, current: root.current, bikes: {} };
    BIKES.forEach(function (b) { var d = root.bikes[b.id]; out.bikes[b.id] = { bike: d.bike, intervals: d.intervals || {}, reminders: d.reminders || [], entries: d.entries }; });
    return out;
  }
  function countAll(r) { return BIKES.map(function (b) { return r.bikes[b.id].entries.length; }); }
  function countText(r) {
    var n = countAll(r), sum = n.reduce(function (a, b) { return a + b; }, 0);
    return sum + (sum === 1 ? ' entry' : ' entries') + ' (' + BIKES.map(function (b, i) { return 'the ' + b.pill + ': ' + n[i]; }).join(', ') + ')';
  }
  function doBackup() {
    var name = FAM.backupName + '-' + today() + '.json';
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
      var d = null, raw = null;
      try { raw = JSON.parse(String(reader.result)); } catch (e) { raw = null; }
      /* a backup holds one log (entries) or several bikes (bikes) */
      var isBackup = !!raw && (Array.isArray(raw.entries) || (!!raw.bikes && typeof raw.bikes === 'object'));
      if (!isBackup) { toast('That file is not a My Moto Log backup.'); return; }
      /* every family's copy stands alone: a backup made by another copy is never loaded here.
         (Backups made before copies were marked carry no family; only the first copy takes those.) */
      var from = typeof raw.family === 'string' ? raw.family : '';
      if (from ? from !== FAM.family : !FAM.takesUnmarkedBackups) { toast('That backup is from a different Moto Log. Nothing was changed.'); return; }
      try { d = MULTI ? cleanAll(raw) : cleanLog(raw); } catch (e) { d = null; }
      if (!d) { toast('That file is not a My Moto Log backup.'); return; }
      var msg = MULTI
        ? 'Replace the log on this phone with this backup? It replaces every bike. The backup has ' + countText(d) + '. This phone has ' + countText(root) + '. This cannot be undone.'
        : 'Replace the log on this phone with this backup? The backup has ' + d.entries.length +
        (d.entries.length === 1 ? ' entry' : ' entries') + '. This phone has ' + state.entries.length +
        '. This cannot be undone.';
      ask(msg, 'Replace').then(function (yes) {
        if (!yes) return;
        d.tipSeen = root.tipSeen;
        if (MULTI) { d.current = cur.id; root = d; state = root.bikes[cur.id]; }   /* stay on the bike in view */
        else { root = d; state = d; }
        if (save()) { closeDialog($('more')); renderAll(); toast(MULTI ? 'Log restored: ' + BIKES.map(function (b) { return 'the ' + b.pill; }).join(' and ') + '.' : 'Log restored.'); }
      });
    };
    reader.readAsText(file);
  }

  /* ---------- wiring ---------- */
  renderPill();
  buildServiceTicks();
  renderRef();
  renderAll();
  $('pill').addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-bike]');
    if (b) switchBike(b.dataset.bike);
  });

  $('who').addEventListener('input', fitWho);
  $('who').addEventListener('change', function () {
    root.name = this.value.trim().slice(0, 30);
    this.value = shownName();
    save();
    renderTop();
  });
  $('who').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') this.blur(); });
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
    if (!e) return;
    if (e.type === 'hours') openHours(e.start ? 'start' : 'edit', e);
    else openSheet(e.type, e);
  });

  $('fHours').addEventListener('input', hoursHint);
  $('fDate').addEventListener('change', hoursHint);
  $('fServices').addEventListener('change', function () {
    showOther();
    if (pickedService() === 'other') $('fOther').focus();
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) {
    b.addEventListener('click', function () { closeDialog(b.closest('dialog')); });
  });
  $('next').addEventListener('click', function (ev) {
    var line = ev.target.closest('button[data-due]');
    if (line) openDue(line.dataset.due);
  });
  /* an error message goes away as soon as the field is typed in again */
  [['remName', 'remErr'], ['remHours', 'remErr'], ['ivHours', 'ivErr'], ['hReading', 'hErr']].forEach(function (pair) {
    $(pair[0]).addEventListener('input', function () { $(pair[1]).hidden = true; });
  });
  $('ivForm').addEventListener('submit', function (ev) { ev.preventDefault(); saveInterval(); });
  $('remAdd').addEventListener('click', function () { openReminder(null); });
  $('remList').addEventListener('click', function (ev) { var b = ev.target.closest('button[data-rem]'); if (b) openReminder(b.dataset.rem); });
  $('remEdit').addEventListener('click', function () { openReminder(String(dueOpen).slice(2)); });
  $('remForm').addEventListener('submit', function (ev) { ev.preventDefault(); saveReminder(); });
  $('remDel').addEventListener('click', removeReminder);
  $('dueLog').addEventListener('click', function () {
    closeDialog($('dueSheet'));
    openSheet('service', null, dueOpen);
  });
  $('meter').addEventListener('click', function () { openHours(latestReading() === null ? 'first' : 'update'); });
  $('hForm').addEventListener('submit', function (ev) { ev.preventDefault(); saveHours(); });
  $('hChangeStart').addEventListener('click', function () { openHours('start'); });
  $('dueStart').addEventListener('click', function () { openHours('start'); });
  $('hDel').addEventListener('click', function () {
    var id = hentry.id;
    ask('Delete this reading? This cannot be undone.', 'Delete').then(function (yes) {
      if (!yes) return;
      state.entries = state.entries.filter(function (x) { return x.id !== id; });
      if (save()) { closeDialog($('hoursSheet')); renderAll(); toast(named('Deleted.', 'from')); }
    });
  });
  $('moreBtn').addEventListener('click', function () { openDialog($('more')); $('more').scrollTop = 0; });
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
      toast(named(editing.id ? 'Saved.' : TYPES[editing.type] + ' added.', 'to'));
    }
  });
  $('del').addEventListener('click', function () {
    var id = editing.id;
    ask('Delete this entry? This cannot be undone.', 'Delete').then(function (yes) {
      if (!yes) return;
      state.entries = state.entries.filter(function (x) { return x.id !== id; });
      if (save()) { closeDialog($('sheet')); renderAll(); toast(named('Deleted.', 'from')); }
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
  if (isIOS() && !standalone && !root.tipSeen) $('tip').hidden = false;
  $('tipOk').addEventListener('click', function () { root.tipSeen = true; save(); $('tip').hidden = true; });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {});
})();
