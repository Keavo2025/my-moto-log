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
  var CAL = [];
  function calOf(s) {
    var out = [];
    if (s.yearly && s.yearly.length) out.push({ id: 'm12', months: 12, name: '12-month service', items: s.yearly });
    if (s.fourYearly && s.fourYearly.length) out.push({ id: 'm48', months: 48, name: '48-month service', items: s.fourYearly });
    return out;
  }
  function useBike(b) { cur = b; DEFAULT_BIKE = b.bike; MAKER = b.maker; S = b.schedule; CAL = calOf(S); }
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
  function isCalId(id) { return CAL.some(function (c) { return c.id === String(id); }); }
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
      var none = e.hours === undefined || e.hours === null || e.hours === '';
      var byDate = e.type === 'service' && Array.isArray(e.services) && e.services.some(isCalId);
      if (none && byDate) { /* a 12-month or 48-month service goes by its date: the reading is optional */ }
      else { if (none || !isFinite(h) || h < 0) return null; o.hours = r1(h); }
    }
    if (e.type === 'service') {
      o.services = (Array.isArray(e.services) ? e.services : []).map(String).filter(function (id) {
        return S.services.some(function (s) { return s.id === id; }) || CAL.some(function (c) { return c.id === id; });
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
    CAL.forEach(function (c) {     /* calendar services: whole months, the same rule */
      var v = d.intervals ? Number(d.intervals[c.id]) : NaN;
      if (isFinite(v) && v >= 1 && v < c.months && v === Math.round(v)) out.intervals[c.id] = v;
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
  /* things the phone remembers beside the log: the tips already seen, and when it was last backed up */
  function keepPhone(to, from) {
    to.tipSeen = !!from.tipSeen;
    if (from.tipSeen2) to.tipSeen2 = true;
    if (typeof from.lastBackup === 'string' && isFinite(Date.parse(from.lastBackup))) to.lastBackup = from.lastBackup;
    return to;
  }
  function load() {
    var parsed = null;
    try { var raw = localStorage.getItem(KEY); if (raw) parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    try {
      if (!MULTI) {
        var d = parsed ? cleanLog(parsed) : null;
        if (d) { keepPhone(d, parsed); return d; }
        return blank();
      }
      var all = parsed ? cleanAll(parsed) : null;
      if (!all && parsed && Array.isArray(parsed.entries)) {
        /* a log saved when this copy had one bike: it becomes the first bike's log, nothing is lost */
        var one = cleanLog(parsed);
        if (one) { all = blankAll(); all.name = one.name; all.bikes[BIKES[0].id] = bikeLog(one); }
      }
      if (all) { keepPhone(all, parsed); return all; }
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
    }).concat(calStatus());
  }
  /* calendar services go by the date they were last logged, not by hours */
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function addMonths(iso, n) {
    var p = iso.split('-').map(Number), y = p[0], m = p[1] - 1 + n, d = p[2];
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    var last = new Date(y, m + 1, 0).getDate();      /* Jan 31 + 1 month = the last day of Feb */
    if (d > last) d = last;
    return y + '-' + ('0' + (m + 1)).slice(-2) + '-' + ('0' + d).slice(-2);
  }
  function fmtMonth(iso) { return MONTHS[Number(iso.slice(5, 7)) - 1] + ' ' + iso.slice(0, 4); }
  function fmtMonths(n) { return 'every ' + n + (n === 1 ? ' month' : ' months'); }
  function ownMonths(c) {
    var v = state.intervals ? state.intervals[c.id] : null;
    return isNum(v) && v >= 1 && v < c.months && v === Math.round(v) ? v : c.months;
  }
  function calStatus() {
    return CAL.map(function (c) {
      var last = null;
      state.entries.forEach(function (e) {
        if (e.type === 'service' && (e.services || []).indexOf(c.id) >= 0 && (last === null || e.date > last)) last = e.date;
      });
      var o = { key: c.id, kind: 'calendar', name: c.name, cal: c, book: c.months, every: ownMonths(c), last: last,
        start: null, fromStart: false, dueAt: null, dueIn: null, dueDate: null, state: 'none' };
      if (last) { o.dueDate = addMonths(last, o.every); o.state = today() > o.dueDate ? 'over' : 'ok'; }
      return o;
    });
  }
  function dueText(st) {
    if (st.kind === 'calendar') return st.state === 'none' ? 'no record yet' : (st.state === 'over' ? 'OVERDUE since ' : 'due ') + fmtMonth(st.dueDate);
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
  window.addEventListener('resize', fitWho);     /* turning the phone changes the letter size: fit the name box again */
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
    var all = serviceStatus();      /* hour lines sorted as before; the calendar lines always after them */
    var list = all.filter(function (x) { return x.kind !== 'calendar'; }).sort(function (a, b) {
      if ((a.state === 'none') !== (b.state === 'none')) return a.state === 'none' ? 1 : -1;
      if (a.state === 'none') return 0;                 /* keep the listed order */
      return a.dueIn - b.dueIn;
    }).concat(all.filter(function (x) { return x.kind === 'calendar'; }));
    var ol = $('next');
    ol.textContent = '';
    list.forEach(function (st) {
      var li = el('li', 's-' + st.state);
      var b = el('button', 'line'); b.type = 'button'; b.dataset.due = st.key;
      var n = el('span', 'n', st.name);
      if (st.kind === 'service' && st.every < st.book) n.appendChild(el('span', 'own', 'yours: ' + fmtEvery(st.every)));
      if (st.kind === 'calendar' && st.every < st.book) n.appendChild(el('span', 'own', 'yours: ' + fmtMonths(st.every)));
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
    var isCal = st.kind === 'calendar';
    (isCal ? [['Interval', fmtMonths(st.every)],
     ['Last done', st.last === null ? 'no record yet' : fmtDate(st.last)],
     ['Due', st.dueDate === null ? '--' : fmtDate(st.dueDate)]] :
    [['Interval', fmtEvery(st.every)],
     ['Last done at', st.last === null ? 'no record yet' : fmtH(st.last) + ' h'],
     ['Due at', st.dueAt === null ? '--' : fmtH(st.dueAt) + ' h']]).forEach(function (row) {
      var d = el('div'); d.appendChild(el('dt', null, row[0])); d.appendChild(el('dd', null, row[1])); dl.appendChild(d);
    });
    var fs = $('dueStart');
    fs.hidden = !st.fromStart;
    if (st.fromStart) fs.textContent = 'Counting from your start at ' + fmtH(st.start) + ' h. Tap to change.';
    var isSvc = st.kind === 'service' || isCal;
    $('ivUnit').textContent = isCal ? 'months' : 'hours';
    $('dueCovers').hidden = isCal;      /* "a 40 covers the 20" is about the hour services only */
    $('ivHours').step = isCal ? '1' : '0.5';
    $('dueLog').textContent = isSvc ? 'Log this service' : 'Log this';
    $('ivForm').hidden = !isSvc; $('dueMaker').hidden = !isSvc; $('dueRem').hidden = isSvc;
    $('ivErr').hidden = true;
    var box = $('dueList'); box.textContent = '';
    if (isSvc) {
      $('ivHours').value = st.every;
      $('ivHours').max = st.book;
      $('ivMaker').textContent = MAKER + '\u2019s manual: ' + fmtEvery(st.book) + '. Yours can be the same or shorter, never longer. Source: ' + S.source + '.';
      if (isCal) {
        $('ivMaker').textContent = MAKER + '\u2019s manual: ' + fmtMonths(st.book) + '. Yours can be the same or shorter, never longer. Source: ' + S.source + '.';
        $('dueCount').textContent = '(' + st.cal.items.length + ')';
        var cul = el('ul', 'check'); st.cal.items.forEach(function (t) { cul.appendChild(itemLi(t, true)); }); box.appendChild(cul);
      } else {
        $('dueCount').textContent = '(' + S.items.filter(function (it) { return it.every === st.sv.hours; }).length + ')';
        box.appendChild(serviceList(st.sv));
      }
    }
    openDialog($('dueSheet'));
    $('dueSheet').scrollTop = 0;
  }

  function entryTitle(e) {
    if (e.type === 'service') {
      var names = S.services.concat(CAL).filter(function (s) { return (e.services || []).indexOf(s.id) >= 0; })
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
      if (e.type === 'service' && start !== null && isNum(e.hours) && e.hours < start) meta.push('before your start');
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
      var pics = photosOf(e.id);
      if (pics.length) {
        var strip = el('div', 'phstrip');
        pics.forEach(function (m, i) {
          var pb = el('button'), im = el('img');
          pb.type = 'button'; pb.dataset.photo = m.id; pb.setAttribute('aria-label', 'Photo ' + (i + 1) + ' of ' + pics.length + ': ' + entryTitle(e));
          im.src = PH.urls[m.id]; im.alt = ''; pb.appendChild(im); strip.appendChild(pb);
        });
        li.appendChild(strip);
      }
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
    $('race').textContent = '';
    var race = S.items.filter(function (it) { return it.race; });
    $('raceCount').textContent = '(' + race.length + ')';
    $('raceCard').hidden = !race.length;      /* a manual with no "after every race" marks shows no such list */
    race.forEach(function (it) { $('race').appendChild(itemLi(it.t, it.shop)); });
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
  /* ---------- photos ----------
     Kept in this copy's own photo store (IndexedDB, the name is in settings.js and no other copy uses it), never in the saved log.
     Two tables: "thumbs" holds the small record of each photo (which bike and entry, sizes, a thumbnail); "full" holds the picture.
     A photo is shrunk on the phone to a JPEG of at most PH_SIDE on its long side before it is kept. */
  var MAX_PHOTOS = 3, PH_SIDE = 1280, PH_QUALITY = 0.75, PH_THUMB = 240, PH_MAX_BYTES = 6 * 1024 * 1024;
  var PH = { db: null, ok: false, meta: [], urls: {}, bigUrl: null, viewing: null, busy: false };
  var phEdit = { keep: [], drop: [], add: [] };     /* the photos of the entry in the form; nothing is kept or deleted until Save */
  function phReq(r) { return new Promise(function (res, rej) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
  function phDone(tx) { return new Promise(function (res, rej) { tx.oncomplete = function () { res(); }; tx.onerror = tx.onabort = function () { rej(tx.error); }; }); }
  function phOpen() {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open(FAM.photoStore, 1);
        r.onupgradeneeded = function () { var db = r.result; db.createObjectStore('thumbs', { keyPath: 'id' }); db.createObjectStore('full', { keyPath: 'id' }); };
        r.onsuccess = function () { PH.db = r.result; PH.ok = true; res(true); };
        r.onerror = r.onblocked = function () { res(false); };
      } catch (e) { res(false); }
    });
  }
  function phLoad() {
    if (!PH.ok) return Promise.resolve();
    return phReq(PH.db.transaction('thumbs').objectStore('thumbs').getAll()).then(function (rows) {
      Object.keys(PH.urls).forEach(function (k) { URL.revokeObjectURL(PH.urls[k]); });
      PH.urls = {};
      PH.meta = rows.sort(function (a, b) { return a.created - b.created; });
      PH.meta.forEach(function (m) { PH.urls[m.id] = URL.createObjectURL(new Blob([m.thumb], { type: 'image/jpeg' })); });
    }).catch(function () { PH.meta = []; });
  }
  function photosOf(entryId) { return PH.meta.filter(function (m) { return m.bike === cur.id && m.entry === entryId; }); }
  function nPhotos(n) { return n + (n === 1 ? ' photo' : ' photos'); }
  function fmtBytes(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
  function toBuf(blob) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { rej(fr.error); }; fr.readAsArrayBuffer(blob); }); }
  function isJpeg(buf) { var u = new Uint8Array(buf); return u.length > 3 && u[0] === 0xFF && u[1] === 0xD8 && u[2] === 0xFF; }
  function jpegOf(img, side, q) {
    var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, side / Math.max(w, h));     /* never made bigger */
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return new Promise(function (res, rej) {
      c.toBlob(function (b) {
        if (!b) return rej(new Error('no picture'));
        toBuf(b).then(function (buf) { if (!isJpeg(buf)) return rej(new Error('not a JPEG')); res({ buf: buf, w: c.width, h: c.height }); }, rej);
      }, 'image/jpeg', q);
    });
  }
  function shrink(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      function end(f, v) { URL.revokeObjectURL(url); f(v); }
      img.onload = function () {
        if (!img.naturalWidth || !img.naturalHeight) return end(rej, new Error('empty'));
        jpegOf(img, PH_SIDE, PH_QUALITY).then(function (full) {
          return jpegOf(img, PH_THUMB, 0.7).then(function (th) { end(res, { buf: full.buf, w: full.w, h: full.h, thumb: th.buf }); });
        }).catch(function (e) { end(rej, e); });
      };
      img.onerror = function () { end(rej, new Error('unreadable')); };
      img.src = url;
    });
  }
  function phDelete(ids) {
    if (!ids.length) return Promise.resolve();
    var tx = PH.db.transaction(['thumbs', 'full'], 'readwrite');
    ids.forEach(function (id) { tx.objectStore('thumbs').delete(id); tx.objectStore('full').delete(id); });
    return phDone(tx);
  }
  /* Save pressed: delete the removed ones, keep the new ones. Answers with how many could not be kept. */
  function phApply(bikeId, entryId, ed) {
    if (!ed.drop.length && !ed.add.length) return Promise.resolve(0);
    if (!PH.ok) return Promise.resolve(ed.add.length);
    var failed = 0, first = PH.meta.length === 0;
    var chain = phDelete(ed.drop).catch(function () {});
    ed.add.forEach(function (a, i) {
      chain = chain.then(function () {
        var id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
        var tx = PH.db.transaction(['thumbs', 'full'], 'readwrite');
        tx.objectStore('full').put({ id: id, data: a.buf });
        tx.objectStore('thumbs').put({ id: id, bike: bikeId, entry: entryId, created: Date.now() + i, w: a.w, h: a.h, bytes: a.buf.byteLength + a.thumb.byteLength, thumb: a.thumb });
        return phDone(tx);
      }).catch(function () { failed++; });
    });
    return chain.then(function () {
      ed.add.forEach(function (a) { URL.revokeObjectURL(a.url); });
      if (first && failed < ed.add.length && navigator.storage && navigator.storage.persist) {
        try { navigator.storage.persist().catch(function () {}); } catch (e) { /* asking is optional */ }     /* the first photo: ask the browser to keep this site's data */
      }
      return phLoad();
    }).then(function () { return failed; });
  }
  function phAfter() { renderHistory(); renderPhotoLine(); }
  function renderPhotoLine() {
    var n = PH.meta.length, bytes = PH.meta.reduce(function (a, m) { return a + (m.bytes || 0); }, 0);
    $('phLine').hidden = !n;
    $('phLine').textContent = n ? 'Photos on this phone: ' + n + ', using ' + fmtBytes(bytes) + '. A backup can hold them too.' : '';
  }
  /* the entry form */
  function phTile(url, n, onOpen, onRemove) {
    var d = el('span', 'phtile'), see = el('button', 'phsee'), i = el('img'), x = el('button', 'phx', 'Remove');
    i.src = url; i.alt = '';
    see.type = 'button'; see.setAttribute('aria-label', 'Open photo ' + n + ' large'); see.addEventListener('click', onOpen);
    x.type = 'button'; x.setAttribute('aria-label', 'Remove photo ' + n); x.addEventListener('click', onRemove);
    see.appendChild(i); d.appendChild(see); d.appendChild(x);
    return d;
  }
  function phFormRender(msg) {
    var row = $('phRow'); row.textContent = '';
    var n = 0;
    phEdit.keep.forEach(function (m) {
      row.appendChild(phTile(PH.urls[m.id], ++n, function () { openPhoto(m.id, true); },
        function () { phEdit.keep = phEdit.keep.filter(function (x) { return x !== m; }); phEdit.drop.push(m.id); phFormRender(); }));
    });
    phEdit.add.forEach(function (a) {
      row.appendChild(phTile(a.url, ++n, function () { showPhoto(a.buf, null, 'Not saved yet', true); },
        function () { URL.revokeObjectURL(a.url); phEdit.add = phEdit.add.filter(function (x) { return x !== a; }); phFormRender(); }));
    });
    n = phEdit.keep.length + phEdit.add.length;
    $('phCount').textContent = '(' + n + ' of ' + MAX_PHOTOS + ')';
    $('phAdd').hidden = !PH.ok || n >= MAX_PHOTOS;
    $('phHint').textContent = msg || (!PH.ok ? 'This browser cannot keep photos.' : phEdit.drop.length ? 'A removed photo is deleted when you save.' : '');
  }
  function phFormOpen(entry) {
    phEdit.add.forEach(function (a) { URL.revokeObjectURL(a.url); });
    phEdit = { keep: entry ? photosOf(entry.id) : [], drop: [], add: [] };
    PH.busy = false; $('save').disabled = false;
    phFormRender();
  }
  function phPicked(file) {
    if (!file || PH.busy || phEdit.keep.length + phEdit.add.length >= MAX_PHOTOS) return;
    PH.busy = true; $('save').disabled = true; $('phAdd').hidden = true; $('phHint').textContent = 'Adding the photo…';
    shrink(file).then(function (r) {
      phEdit.add.push({ buf: r.buf, thumb: r.thumb, w: r.w, h: r.h, url: URL.createObjectURL(new Blob([r.thumb], { type: 'image/jpeg' })) });
      PH.busy = false; $('save').disabled = false; phFormRender();
    }).catch(function () { PH.busy = false; $('save').disabled = false; phFormRender('That photo could not be read. Nothing was added.'); });
  }
  /* one photo, large */
  function showPhoto(buf, id, meta, lookOnly) {
    if (PH.bigUrl) URL.revokeObjectURL(PH.bigUrl);
    PH.bigUrl = URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' })); PH.viewing = lookOnly ? null : id;
    $('phBig').src = PH.bigUrl; $('phBig').alt = meta ? 'Photo: ' + meta : 'Photo';
    $('phMeta').textContent = meta;
    $('phDelRow').hidden = !!lookOnly;       /* opened from an entry's form it is for looking only: removing stays with the x and happens on Save */
    $('phLook').hidden = !lookOnly;
    openDialog($('phView')); $('phView').scrollTop = 0;
  }
  function openPhoto(id, lookOnly) {
    var m = PH.meta.filter(function (x) { return x.id === id; })[0];
    if (!m || !PH.ok) return;
    phReq(PH.db.transaction('full').objectStore('full').get(id)).then(function (rec) {
      if (!rec) throw new Error('gone');
      var e = state.entries.filter(function (x) { return x.id === m.entry; })[0];
      showPhoto(rec.data, id, e ? fmtDate(e.date) + ' · ' + entryTitle(e) : '', lookOnly);
    }).catch(function () { toast('That photo could not be opened.'); });
  }
  function deletePhoto() {
    var id = PH.viewing;
    if (!id) return;
    ask('Delete this photo? This cannot be undone.', 'Delete').then(function (yes) {
      if (!yes) return;
      phDelete([id]).then(phLoad).then(function () { closeDialog($('phView')); phAfter(); toast('Photo deleted.'); })
        .catch(function () { toast('That photo could not be deleted.'); });
    });
  }
  /* backup: the photos go in the same file, as text */
  function b64(buf) { var u = new Uint8Array(buf), s = '', i; for (i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(str) { var s = atob(str), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
  function backupParts() {       /* the log's text, then one piece per photo (read one at a time, so a phone never holds them all at once as text) */
    var base = JSON.stringify(backupData(), null, 2);
    var parts = [base.slice(0, base.lastIndexOf('}')).replace(/\s+$/, ''), ',\n  "photos": ['];
    var chain = Promise.resolve(), count = 0;
    PH.meta.forEach(function (m) {
      chain = chain.then(function () {
        return phReq(PH.db.transaction('full').objectStore('full').get(m.id)).then(function (rec) {
          if (!rec) throw new Error('a photo is missing');
          parts.push(new Blob([(count++ ? ',' : '') + '\n    ' + JSON.stringify({ id: m.id, bike: m.bike, entry: m.entry, created: m.created, w: m.w, h: m.h, data: b64(rec.data), thumb: b64(m.thumb) })]));
        });
      });
    });
    return chain.then(function () { parts.push('\n  ]\n}'); return parts; });
  }
  /* the photos on this phone whose entry is in the log d (same bike, same entry) */
  function phStaying(d) {
    return PH.meta.filter(function (m) {
      var log = MULTI ? d.bikes[m.bike] : (m.bike === '' ? d : null);
      return !!log && log.entries.some(function (e) { return e.id === m.entry; });
    });
  }
  /* restore: the file's photos replace this phone's. Only JPEGs that belong to an entry of the restored log are taken, 3 an entry. */
  function phRestore(list, d) {
    if (!PH.ok) return Promise.resolve({ kept: 0, skipped: list.length });
    var ids = {}, good = [], seen = {}, skipped = 0;
    BIKES.forEach(function (b) { var log = MULTI ? d.bikes[b.id] : d; ids[b.id] = {}; log.entries.forEach(function (e) { ids[b.id][e.id] = 0; }); });
    list.forEach(function (p) {
      try {
        var bike = MULTI ? String(p.bike) : '', entry = String(p.entry);
        if (typeof p.id !== 'string' || !p.id || p.id.length > 60 || seen[p.id] || !ids[bike] || !Object.prototype.hasOwnProperty.call(ids[bike], entry) || ids[bike][entry] >= MAX_PHOTOS) throw new Error('not for this log');
        var data = unb64(String(p.data)), thumb = unb64(String(p.thumb));
        if (!isJpeg(data) || !isJpeg(thumb) || data.byteLength > PH_MAX_BYTES || thumb.byteLength > 400000) throw new Error('not a photo');
        ids[bike][entry]++; seen[p.id] = 1;
        good.push({ id: p.id, bike: bike, entry: entry, created: isNum(p.created) ? p.created : Date.now(), w: isNum(p.w) ? p.w : 0, h: isNum(p.h) ? p.h : 0, data: data, thumb: thumb });
      } catch (e) { skipped++; }
    });
    function wipe() { var t = PH.db.transaction(['thumbs', 'full'], 'readwrite'); t.objectStore('thumbs').clear(); t.objectStore('full').clear(); return t; }
    var tx = wipe();
    good.forEach(function (g) {
      tx.objectStore('full').put({ id: g.id, data: g.data });
      tx.objectStore('thumbs').put({ id: g.id, bike: g.bike, entry: g.entry, created: g.created, w: g.w, h: g.h, bytes: g.data.byteLength + g.thumb.byteLength, thumb: g.thumb });
    });
    return phDone(tx).then(function () { return { kept: good.length, skipped: skipped }; }, function () {
      /* they did not fit: the old photos belong to a log that is gone, so they go too */
      return phDone(wipe()).catch(function () {}).then(function () { return { kept: 0, skipped: list.length }; });
    }).then(function (r) { return phLoad().then(function () { return r; }); });
  }

  /* ---------- the backup reminder ---------- */
  function hasData() {
    return MULTI ? BIKES.some(function (b) { return root.bikes[b.id].entries.length > 0; }) : state.entries.length > 0;
  }
  function backupAge() {     /* whole days since the last backup, or null if there has been none */
    var t = root.lastBackup ? Date.parse(root.lastBackup) : NaN;
    return isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 86400000)) : null;
  }
  function backupText() {
    var d = backupAge();
    return d === null ? 'No backup recorded yet' : d === 0 ? 'Last backup: today' : d === 1 ? 'Last backup: 1 day ago' : 'Last backup: ' + d + ' days ago';
  }
  function renderBackup() {
    var some = hasData(), d = backupAge();
    $('bkLast').textContent = some ? backupText() + '.' : '';
    $('bkCard').hidden = !(some && (d === null || d > 30));     /* something to lose, and no backup in the last 30 days */
    $('bkText').textContent = backupText();
  }
  function markBackedUp() { root.lastBackup = new Date().toISOString(); save(); renderBackup(); }

  /* ---------- this year's numbers ---------- */
  function seasonOf(log, year) {
    var from = year + '-01-01', to = year + '-12-31', rides = 0, cents = 0, before = null, first = null, top = null;
    log.entries.forEach(function (e) {
      var inYear = e.date >= from && e.date <= to;
      if (inYear && e.type === 'ride') rides++;
      if (inYear && e.type === 'part' && isNum(e.cost)) cents += Math.round(e.cost * 100);
      if (!isNum(e.hours)) return;
      if (e.date < from) { if (before === null || e.hours > before) before = e.hours; }
      else if (inYear) {
        if (top === null || e.hours > top) top = e.hours;
        if (!first || e.date < first.date || (e.date === first.date && e.created < first.created)) first = e;
      }
    });
    /* hours added on the meter this year: from the last reading before the year (or the year's first reading) to its highest */
    var base = before !== null ? before : (first ? first.hours : null);
    return { rides: rides, cents: cents, hours: top === null || base === null ? 0 : Math.max(0, r1(top - base)) };
  }
  function seasonRow(dl, s) {
    dl.textContent = '';
    [['Rides', String(s.rides)], ['Hours added', fmtH(s.hours) + ' h'], ['Spent on parts', money(s.cents / 100)]].forEach(function (p) {
      var d = el('div'); d.appendChild(el('dt', null, p[0])); d.appendChild(el('dd', null, p[1])); dl.appendChild(d);
    });
  }
  function renderSeason() {
    var year = new Date().getFullYear();
    $('season').hidden = !hasData();
    $('seasonH').textContent = year + ' season' + (MULTI ? ' \u00b7 the ' + cur.pill : '');
    seasonRow($('seasonOne'), seasonOf(state, year));
    $('seasonAllH').hidden = $('seasonAll').hidden = !MULTI;
    if (MULTI) {
      var sum = { rides: 0, cents: 0, hours: 0 };
      BIKES.forEach(function (b) { var s = seasonOf(root.bikes[b.id], year); sum.rides += s.rides; sum.cents += s.cents; sum.hours = r1(sum.hours + s.hours); });
      $('seasonAllH').textContent = (BIKES.length === 2 ? 'Both bikes' : 'All bikes') + ' together';
      seasonRow($('seasonAll'), sum);
    }
  }

  /* ---------- the service record: one clean page, every service and part ---------- */
  function buildRecord() {
    var box = $('record'); box.textContent = '';
    box.appendChild(el('h1', null, titleText() + ' \u00b7 service record'));
    box.appendChild(el('p', 'sub', state.bike));
    var now = latestReading();
    box.appendChild(el('p', 'meta', (now === null ? '' : 'Hour meter: ' + fmtH(now) + ' h \u00b7 ') + 'Printed ' + fmtDate(today())));
    var rows = state.entries.filter(function (e) { return e.type === 'service' || e.type === 'part'; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.created - b.created; });
    if (!rows.length) { box.appendChild(el('p', 'none', 'No services or parts logged yet.')); return 0; }
    var t = el('table'), th = el('thead'), hr = el('tr');
    [['Date', 'd'], ['Hours', 'n'], ['Service or part', null], ['Cost', 'n']].forEach(function (c) { var x = el('th', c[1], c[0]); x.scope = 'col'; hr.appendChild(x); });
    th.appendChild(hr); t.appendChild(th);
    var tb = el('tbody'), cents = 0;
    rows.forEach(function (e) {
      var tr = el('tr');
      tr.appendChild(el('td', 'd', fmtDate(e.date)));
      tr.appendChild(el('td', 'n', isNum(e.hours) ? fmtH(e.hours) + ' h' : ''));
      var what = el('td', null, (e.type === 'part' ? 'Part: ' : '') + entryTitle(e));
      var nt = [e.type === 'part' && e.where ? 'Bought: ' + e.where : '', e.notes || ''].filter(Boolean).join('. ');
      if (nt) what.appendChild(el('span', 'nt', nt));     /* where it was bought and the notes sit under the name, so the page fits a phone */
      tr.appendChild(what);
      if (e.type === 'part' && isNum(e.cost)) cents += Math.round(e.cost * 100);
      tr.appendChild(el('td', 'n', e.type === 'part' ? money(e.cost || 0) : ''));
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    var tf = el('tfoot'), fr = el('tr'), lab = el('td', null, 'Spent on parts'); lab.colSpan = 3;
    fr.appendChild(lab); fr.appendChild(el('td', 'n', money(cents / 100)));
    tf.appendChild(fr); t.appendChild(tf); box.appendChild(t);
    return rows.length;
  }
  function printRecord() {
    var pr = $('printRoot'); pr.textContent = '';
    var copy = $('record').cloneNode(true); copy.removeAttribute('id'); pr.appendChild(copy);
    document.documentElement.classList.add('printing');
    var done = function () { document.documentElement.classList.remove('printing'); pr.textContent = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    try { window.print(); } catch (e) { done(); toast('This phone could not open Print.'); }
  }

  /* ---------- specs, and the checks before riding (both from the bike's own manual, in settings.js) ---------- */
  function renderQuick() {
    $('specOpen').hidden = !(S.specs && S.specs.rows && S.specs.rows.length);
    $('rideOpen').hidden = !(S.before && S.before.items && S.before.items.length);
    $('quick').hidden = $('specOpen').hidden && $('rideOpen').hidden;
  }
  function openSpecs() {
    $('specBike').textContent = state.bike;
    var dl = $('specList'); dl.textContent = '';
    S.specs.rows.forEach(function (r) {
      var d = el('div'); d.appendChild(el('dt', null, r.k)); d.appendChild(el('span', 'pg', 'p. ' + r.p));
      r.v.forEach(function (line) { d.appendChild(el('dd', null, line)); });
      if (r.note) d.appendChild(el('dd', 'sn', r.note));
      dl.appendChild(d);
    });
    $('specSrc').textContent = 'From the ' + S.specs.source + '. The page is beside each line.';
    openDialog($('specSheet')); $('specSheet').scrollTop = 0;
  }
  function rideCount() {
    var all = document.querySelectorAll('#rideList input'), n = document.querySelectorAll('#rideList input:checked').length;
    $('rideCount').textContent = n === all.length ? 'All ' + all.length + ' checked.' : n + ' of ' + all.length + ' checked';
    $('rideCount').classList.toggle('done', n === all.length);
  }
  function openRide() {
    $('rideBike').textContent = state.bike;
    var ul = $('rideList'); ul.textContent = '';       /* built fresh every time: the ticks are never kept */
    S.before.items.forEach(function (t) {
      var li = el('li'), lab = el('label'), cb = el('input'); cb.type = 'checkbox';
      lab.appendChild(cb); lab.appendChild(el('span', null, t)); li.appendChild(lab); ul.appendChild(li);
    });
    $('rideSrc').textContent = 'From ' + MAKER + '\u2019s manual, page ' + S.before.page + ': checks before every ride. The ticks are not kept.';
    rideCount();
    openDialog($('rideSheet')); $('rideSheet').scrollTop = 0;
  }

  function renderAll() { renderTop(); renderHistory(); renderReminders(); renderBackup(); renderSeason(); renderQuick(); renderPhotoLine(); }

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
  function ask(msg, yesLabel, plain) {       /* plain: the yes button is not a delete or a replace, so it is not red */
    return new Promise(function (resolve) {
      var d = $('ask');
      $('askMsg').textContent = msg;
      $('askYes').textContent = yesLabel;
      $('askYes').classList.toggle('danger', !plain);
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
      .concat(CAL.map(function (c) { return [c.id, c.name]; }))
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
  function hoursLabel() {
    $('hoursLabel').textContent = editing.type === 'ride' ? 'Hour-meter reading after the ride'
      : 'Hour-meter reading' + (editing.type === 'service' && isCalId(pickedService()) ? ' (optional)' : '');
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
    hoursLabel();
    phFormOpen(entry);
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
      if (raw === '' && type === 'service' && isCalId(pickedService())) { /* optional on a calendar service */ }
      else if (raw === '' || !isFinite(h) || h < 0) return fail('Enter the hour-meter reading.', $('fHours'));
      else o.hours = h;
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
    if (!st || (st.kind !== 'service' && st.kind !== 'calendar')) return;
    var raw = $('ivHours').value.trim(), v = Number(raw), e = $('ivErr');
    function bad(msg) { e.textContent = msg; e.hidden = false; $('ivHours').focus(); }
    if (st.kind === 'calendar') {
      if (raw === '' || !isFinite(v) || v < 1 || v !== Math.round(v)) return bad('Enter a whole number of months, 1 or more.');
      if (v > st.book) return bad(MAKER + '\u2019s manual says ' + fmtMonths(st.book) + '. Yours can be the same or shorter, not longer.');
      if (!state.intervals) state.intervals = {};
      if (v === st.book) delete state.intervals[st.key]; else state.intervals[st.key] = v;
      if (save()) { renderAll(); openDue(dueOpen); toast(named(v === st.book ? 'Back to ' + MAKER + '\u2019s ' + fmtMonths(st.book) + '.' : 'Now ' + fmtMonths(v) + ' on this phone.', 'for')); }
      return;
    }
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
    function logOnly() { sendBackup([JSON.stringify(backupData(), null, 2)], name); }
    if (!PH.ok || !PH.meta.length) { logOnly(); return; }
    /* with photos on the phone the file is made first, so its size can be shown; the log alone can always be backed up */
    var n = PH.meta.length;
    toast('Getting the backup ready\u2026');
    backupParts().then(function (parts) {
      return askBackup('Back up the log with its ' + nPhotos(n) + ', or the log only?', 'Log and photos (about ' + fmtBytes(new Blob(parts).size) + ')')
        .then(function (pick) { if (pick === 'both') sendBackup(parts, name); else if (pick === 'log') logOnly(); });
    }).catch(function () {
      ask('The photos could not be read. Back up the log without its photos?', 'Back up', true).then(function (yes) { if (yes) logOnly(); });
    });
  }
  function askBackup(msg, bothLabel) {       /* answers 'both', 'log' or null */
    return new Promise(function (resolve) {
      var d = $('bkAsk');
      $('bkAskMsg').textContent = msg; $('bkBoth').textContent = bothLabel;
      function done(v) { $('bkBoth').onclick = $('bkLog').onclick = $('bkCancel').onclick = d.oncancel = null; closeDialog(d); resolve(v); }
      $('bkBoth').onclick = function () { done('both'); };
      $('bkLog').onclick = function () { done('log'); };
      $('bkCancel').onclick = function () { done(null); };
      d.oncancel = function (ev) { ev.preventDefault(); done(null); };
      openDialog(d);
    });
  }
  function sendBackup(text, name) {       /* text: the pieces of the file */
    try {
      if (isIOS() && window.File && navigator.canShare) {
        var file = new File(text, name, { type: 'application/json' });
        if (navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: 'My Moto Log backup' }).then(markBackedUp).catch(function () {});
          return;
        }
      }
    } catch (e) { /* fall back to a plain download */ }
    var url = URL.createObjectURL(new Blob(text, { type: 'application/json' }));
    var a = el('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    markBackedUp();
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
      var hasList = Array.isArray(raw.photos), filePh = hasList ? raw.photos : [];
      var have = PH.meta.length, stay = hasList ? 0 : phStaying(d).length, gone = have - stay;
      if (hasList && (filePh.length || have)) msg = msg.replace('This cannot be undone.', 'The backup has ' + nPhotos(filePh.length) + '. This phone has ' + nPhotos(have) + '; they are replaced too. This cannot be undone.');
      if (!hasList && have) msg = msg.replace('This cannot be undone.', 'This backup holds the log only. ' + (gone === 0
        ? 'This phone\u2019s ' + nPhotos(have) + (have === 1 ? ' stays with its entry.' : ' stay with their entries.')
        : 'Of this phone\u2019s ' + nPhotos(have) + ', ' + stay + (stay === 1 ? ' stays' : ' stay') + ' and ' + gone + (gone === 1 ? ' is' : ' are') + ' deleted, because ' + (gone === 1 ? 'its entry is' : 'their entries are') + ' not in the backup.') + ' This cannot be undone.');
      ask(msg, 'Replace').then(function (yes) {
        if (!yes) return;
        keepPhone(d, root);
        if (typeof raw.exported === 'string' && isFinite(Date.parse(raw.exported)) && Date.parse(raw.exported) <= Date.now()) d.lastBackup = raw.exported;   /* this log is exactly what that file holds */
        if (MULTI) { d.current = cur.id; root = d; state = root.bikes[cur.id]; }   /* stay on the bike in view */
        else { root = d; state = d; }
        if (save()) {
          var done = MULTI ? 'Log restored: ' + BIKES.map(function (b) { return 'the ' + b.pill; }).join(' and ') + '.' : 'Log restored.';
          closeDialog($('more')); renderAll();
          if (!have && !filePh.length) { toast(done); return; }
          if (!hasList) {       /* a log-only backup: the phone's photos stay with the entries that are still in the log */
            var keep = phStaying(d).map(function (m) { return m.id; });
            var drop = PH.meta.filter(function (m) { return keep.indexOf(m.id) < 0; }).map(function (m) { return m.id; });
            phDelete(drop).catch(function () {}).then(phLoad).then(function () {
              phAfter();
              toast(done + (keep.length ? ' ' + nPhotos(keep.length) + ' kept.' : '') + (drop.length ? ' ' + nPhotos(drop.length) + ' deleted.' : ''));
            });
            return;
          }
          phRestore(filePh, d).then(function (r) {
            phAfter();
            toast(done + (r.kept ? ' ' + nPhotos(r.kept) + ' restored.' : '') + (r.skipped ? ' ' + nPhotos(r.skipped) + ' could not be restored.' : ''));
          });
        }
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
    var pb = ev.target.closest('button[data-photo]');
    if (pb) { openPhoto(pb.dataset.photo); return; }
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
    hoursLabel();
    $('err').hidden = true;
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
    if (PH.busy) return;       /* a photo is still being made small */
    var eid;
    if (editing.id) {
      var old = state.entries.filter(function (x) { return x.id === editing.id; })[0];
      o.id = old.id; o.created = old.created;
      var clean = cleanEntry(o);
      state.entries = state.entries.map(function (x) { return x.id === old.id ? clean : x; });
      eid = old.id;
    } else {
      o.created = Date.now();
      var fresh = cleanEntry(o);
      state.entries.push(fresh);
      eid = fresh.id;
    }
    if (save()) {
      var ed = phEdit; phEdit = { keep: [], drop: [], add: [] };
      closeDialog($('sheet'));
      renderAll();
      toast(named(editing.id ? 'Saved.' : TYPES[editing.type] + ' added.', 'to'));
      /* the entry is saved first; then its photos. If one cannot be kept, the entry stays and the phone says so. */
      phApply(cur.id, eid, ed).then(function (failed) {
        phAfter();
        if (failed) toast('Saved, but ' + nPhotos(failed) + ' could not be kept on this phone.');
      });
    }
  });
  $('del').addEventListener('click', function () {
    var id = editing.id, pics = photosOf(id).map(function (m) { return m.id; });
    ask('Delete this entry' + (pics.length ? ' and its ' + nPhotos(pics.length) : '') + '? This cannot be undone.', 'Delete').then(function (yes) {
      if (!yes) return;
      state.entries = state.entries.filter(function (x) { return x.id !== id; });
      if (save()) {
        closeDialog($('sheet')); renderAll(); toast(named('Deleted.', 'from'));
        if (pics.length && PH.ok) phDelete(pics).catch(function () {}).then(phLoad).then(phAfter);
      }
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
  /* the iPhone tip, shown once in Safari (never in the Home Screen app). It has two wordings: before anything is logged, and after. */
  if (isIOS() && !standalone && !root.tipSeen2) {
    $('tip').hidden = false;
    $('tipNew').hidden = hasData(); $('tipHas').hidden = !hasData();
  }
  $('tipOk').addEventListener('click', function () { root.tipSeen = true; root.tipSeen2 = true; save(); $('tip').hidden = true; });
  $('bkNow').addEventListener('click', doBackup);
  $('phAdd').addEventListener('click', function () { $('phFile').value = ''; $('phFile').click(); });
  $('phFile').addEventListener('change', function () { phPicked(this.files && this.files[0]); });
  $('phDel').addEventListener('click', deletePhoto);
  phOpen().then(phLoad).then(phAfter);
  $('specOpen').addEventListener('click', openSpecs);
  $('rideOpen').addEventListener('click', openRide);
  $('rideList').addEventListener('change', rideCount);
  $('recOpen').addEventListener('click', function () { buildRecord(); closeDialog($('more')); openDialog($('recSheet')); $('recSheet').scrollTop = 0; });
  $('recPrint').addEventListener('click', printRecord);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {});
})();
