// Cups: log every cup of coffee as a little picture. Tomato + cream stamp-card system.
(() => {
'use strict';
const BASE = window.CUPS_BASE || '../';
const IMG = BASE + 'assets/web/cups/';
const $app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------- the cups ----------------
// h = real-world height relative to the tallest cup, so an espresso stands shorter than a to-go cup
// typical caffeine per serving, in mg (rough, for a feel, not a lab number)
const MG = { espresso: 63, cortado: 126, cappuccino: 126, flatwhite: 130, latte: 126, americano: 126, drip: 145, pourover: 160, coldbrew: 200, icedlatte: 126, togo: 190, mocha: 126, matcha: 70, olla: 110 };
const KINDS = [
  ['espresso', 'Espresso', .5], ['cortado', 'Cortado', .58], ['cappuccino', 'Cappuccino', .7], ['flatwhite', 'Flat white', .62],
  ['latte', 'Latte', .88], ['americano', 'Americano', .66], ['drip', 'Drip', .74], ['pourover', 'Pour-over', .62],
  ['coldbrew', 'Cold brew', 1], ['icedlatte', 'Iced latte', .98], ['togo', 'To go', 1], ['mocha', 'Mocha', .92],
  ['matcha', 'Matcha', .7], ['olla', 'Café de olla', .7],
].map(([id, name, h]) => ({ id, name, h, mg: MG[id] }));
const K = Object.fromEntries(KINDS.map(k => [k.id, k]));
// strength picked when you stamp: scales the typical caffeine for that kind
const STRENGTH = [['decaf', 'Decaf', 0], ['single', 'Light', .5], ['regular', 'Regular', 1], ['double', 'Double', 2]];
const baseMg = e => e.kind === 'photo' ? 100 : (K[e.kind] || K.drip).mg;
const mgOf = e => e.mg ?? Math.round(baseMg(e) * ((STRENGTH.find(x => x[0] === (e.strength || 'regular')) || STRENGTH[2])[2]));
const mgDay = cs => cs.reduce((a, e) => a + mgOf(e), 0);
const GUIDE = 400;   // the usual daily guidance for adults (FDA)
const kindName = e => e.kind === 'photo' ? (e.label || 'My cup') : (K[e.kind] || {}).name || 'Coffee';

// ---------------- storage: IndexedDB (photos are blobs) ----------------
let db, CUPS = [];
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('cups', 1); r.onupgradeneeded = () => r.result.createObjectStore('cups', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = (mode, fn) => new Promise((res, rej) => { const t = db.transaction('cups', mode); fn(t.objectStore('cups')); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
async function loadAll() { CUPS = await new Promise(res => { const out = []; const c = db.transaction('cups').objectStore('cups').openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out.push(cur.value); cur.continue(); } else res(out); }; }); CUPS.sort((a, b) => a.at - b.at); urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); }
const nudgeWidget = () => { try { window.webkit?.messageHandlers?.cups?.postMessage('changed'); } catch (e) {} };
const putCup = e => tx('readwrite', st => st.put(e)).then(loadAll).then(() => pushCup(e)).then(nudgeWidget);
const delCup = id => tx('readwrite', st => st.delete(id)).then(loadAll).then(() => unpushCup(id)).then(nudgeWidget);
const urls = new Map();
const photoUrl = e => { if (!urls.has(e.id)) urls.set(e.id, URL.createObjectURL(e.photo)); return urls.get(e.id); };
let PREF; try { PREF = JSON.parse(localStorage.getItem('cups.pref') || '{}'); } catch (e) { PREF = {}; }
const savePref = () => { try { localStorage.setItem('cups.pref', JSON.stringify(PREF)); } catch (e) {} };

// ---------------- dates ----------------
const dkey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const todayKey = () => dkey(Date.now());
const onDay = k => CUPS.filter(e => dkey(e.at) === k);
const fmtTime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase();
const shortTime = t => fmtTime(t).replace('am', 'a').replace('pm', 'p');
const fmtDay = (d, o) => d.toLocaleDateString('en-US', o);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayNo = d => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);   // card number = day of the year

// ---------------- a cup picture at a given height (px) ----------------
function cupPic(e, h) {
  if (e.kind === 'photo' && e.photo) return e.cut
    ? `<img class="cup" src="${photoUrl(e)}" alt="${esc(kindName(e))}" style="height:${Math.round(h * .82)}px;max-width:${Math.round(h * 1.1)}px;object-fit:contain">`
    : `<img class="snap" src="${photoUrl(e)}" alt="${esc(kindName(e))}" style="height:${Math.round(h * .66)}px">`;
  const k = K[e.kind] || K.drip;
  return `<img class="cup" src="${IMG}${k.id}.png" alt="${esc(k.name)}" style="height:${Math.round(h * k.h)}px">`;
}

// ---------------- chrome ----------------
const ICON = {
  back: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  cam: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg>',
  sound: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/></svg>',
  mute: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M16 10l4 4M20 10l-4 4"/></svg>',
  plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
};
// a coffee-ring stain, for the paper pages
const RING = st => `<svg class="ring" viewBox="0 0 200 200" style="${st}" aria-hidden="true"><circle cx="100" cy="100" r="74" fill="none" stroke="#8a4a2b" stroke-width="7" stroke-dasharray="300 18 60 12 90 8" opacity=".55"/><circle cx="100" cy="100" r="70" fill="none" stroke="#8a4a2b" stroke-width="2" opacity=".35"/><path d="M38 132c-6 4-9 10-6 13s9 0 12-6" fill="#8a4a2b" opacity=".35"/></svg>`;
const tabs = on => `<nav class="tabs">${[['today', 'Today'], ['cal', 'Punch card'], ['friends', 'Friends'], ['month', 'Month']].map(([r, t]) => `<a href="#/${r}" class="${r === on ? 'on' : ''}">${t}</a>`).join('')}</nav>`;
function toast(m) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; $app.appendChild(t); setTimeout(() => t.remove(), 1800); }

// ---------------- screens ----------------
const screens = {};
let justAdded = null;

screens.today = () => {
  const k = todayKey(), cups = onDay(k), n = cups.length, now = new Date();
  // ten stamps to a card, like a real loyalty card: full cards get stamped, a fresh one starts below
  const last = cups[n - 1];
  const cards = Math.max(1, Math.ceil((n + 1) / 10));
  const cardHtml = Array.from({ length: cards }, (_, c) => {
    const slots = Array.from({ length: 10 }, (_, s) => {
      const i = c * 10 + s, e = cups[i];
      if (e) return `<button class="slot f ${e.id === justAdded ? 'land' : ''}" data-id="${e.id}" aria-label="${esc(kindName(e))} at ${fmtTime(e.at)}"><div class="pic" style="transform:rotate(${tilt(e.id)}deg)">${cupPic(e, 54)}</div><span class="tag t">${shortTime(e.at)}</span></button>`;
      return i === n ? `<button class="slot next" id="nextslot" aria-label="Stamp a cup"><span class="num">+</span></button>` : `<div class="slot"><span class="num">${s + 1}</span></div>`;
    }).join('');
    const full = (c + 1) * 10 <= n, isLast = c === cards - 1;
    return `<div class="card ${c ? 'second' : ''}" style="${c ? 'margin-top:12px' : ''}"><span class="hole"></span>
      <div class="hd"><span class="disp" style="font-size:26px">${fmtDay(now, { weekday: 'long' })}${cards > 1 ? ` <span class="serif" style="font-size:18px;text-transform:none">card ${c + 1}</span>` : ''}</span><span class="label mute">No. ${String(dayNo(now)).padStart(4, '0')}${cards > 1 ? '-' + (c + 1) : ''}</span></div>
      <div class="slots">${slots}</div>
      ${isLast ? `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-top:14px;min-height:22px">${last ? `<span class="serif clamp2" style="font-size:17px">${esc(kindName(last))}${last.where ? ` at ${esc(last.where)}` : ''}${last.note ? `. ${esc(last.note)}` : ''}</span><span class="label" style="flex:none">${fmtTime(last.at)}</span>` : `<span class="serif mute" style="font-size:17px">Every cup gets a stamp.</span>`}</div>` : ''}
      ${full ? `<div class="stampmark fullcard ${n === (c + 1) * 10 && justAdded ? 'thunk' : ''}">Full card<small>free refill, from yourself</small></div>` : ''}
    </div>`;
  }).join('');
  const start = new Date(now); start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const weekTotal = week.reduce((a, d) => a + onDay(dkey(d)).length, 0);
  const dots = week.map(d => { const dk = dkey(d), c = onDay(dk).length, fut = d > now && dk !== k;
    return `<a href="#/day/${dk}" style="${fut ? 'pointer-events:none;opacity:.4' : ''}"><span class="c ${c ? 'f' : ''} ${dk === k ? 'today' : ''}">${c || ''}</span><span class="d">${fmtDay(d, { weekday: 'short' }).slice(0, 2)}</span></a>`; }).join('');
  const streak = streakNow();
  return { bg: 'var(--tomato)', html: `
  <div class="top label on-tomato"><span>Cups</span><span style="display:flex;align-items:center;gap:12px">${fmtDay(now, { weekday: 'short', month: 'short', day: 'numeric' })}<button id="snd" aria-label="${PREF.mute ? 'Sound off' : 'Sound on'}" style="min-height:30px">${PREF.mute ? ICON.mute : ICON.sound}</button></span></div>
  <div class="scroll" style="display:flex;flex-direction:column;padding-bottom:16px">
    <div style="padding:10px 20px 18px" class="on-tomato">
      <div class="disp" style="font-size:${n >= 100 ? 80 : 96}px">${n} ${n === 1 ? 'cup' : 'cups'}</div>
      <div class="serif" style="font-size:26px;margin-top:6px">${subtitle(n, now)}</div>
      ${n ? meter(mgDay(cups)) : ''}
    </div>
    ${cardHtml}
    <div class="card" style="margin-top:12px;padding:12px 16px 10px">
      <div class="hd" style="margin-bottom:10px"><span class="label">This week</span><span class="label mute">${streak > 1 ? `<span class="streak">${streak}-day streak</span>` : ''}${weekTotal} ${weekTotal === 1 ? 'cup' : 'cups'}</span></div>
      <div class="dots">${dots}</div>
    </div>
    <div style="margin-top:auto;padding:22px 20px 0"><button class="btn" id="log">${ICON.plus} Stamp a cup</button>${PREF.sample ? `<button class="label on-tomato" id="fresh" style="display:block;margin:14px auto 0;text-decoration:underline;text-underline-offset:3px">These are sample cups. Start fresh</button>` : CUPS.length < 3 ? `<button class="label on-tomato" id="sample" style="display:block;margin:14px auto 0;text-decoration:underline;text-underline-offset:3px">New here? Try a sample month</button>` : ''}</div>
  </div>${tabs('today')}`,
  mount(el) {
    el.querySelector('#log').onclick = () => logSheet();
    // a first-time visitor can fill the app with a sample month, then wipe just the samples
    const sm = el.querySelector('#sample'); if (sm) sm.onclick = async () => { await seedDemo(true);
      // the sample always shows a morning already under way, whatever the real time is
      const t = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); };
      await tx('readwrite', st => [['flatwhite', t(7, 12), 'Home', ''], ['cortado', t(9, 40), 'The corner café', 'Best one this week.'], ['espresso', t(13, 5), 'Office kitchen', 'Needed this.']].forEach(([kind, at, where, note], i) => st.put({ id: 'dtoday' + i, kind, at, where, note })));
      PREF.sample = true; savePref(); await loadAll(); render(); };
    const fr = el.querySelector('#fresh'); if (fr) fr.onclick = async () => { const ids = CUPS.filter(e => /^d/.test(e.id)).map(e => e.id); await tx('readwrite', st => ids.forEach(id => st.delete(id))); PREF.sample = false; savePref(); await loadAll(); render(); };
    const ns = el.querySelector('#nextslot'); if (ns) ns.onclick = () => logSheet();
    el.querySelectorAll('.slot[data-id]').forEach(b => b.onclick = () => logSheet(CUPS.find(e => e.id === b.dataset.id)));
    el.querySelector('#snd').onclick = () => { PREF.mute = !PREF.mute; savePref(); render(); if (!PREF.mute) sfx(); };
    if (justAdded) { const land = el.querySelector('.slot.land'); if (land) land.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); setTimeout(() => justAdded = null, 700); }
  } };
};
// caffeine so far today, against the usual 400 mg daily guide
function meter(mg) {
  const pct = Math.min(100, mg / GUIDE * 100), over = mg > GUIDE;
  return `<div class="meter ${over ? 'over' : ''}"><div class="bar"><i style="width:${pct}%"></i></div><span><b>≈ ${mg} mg</b> caffeine${over ? ' · past the 400 mg guide' : ` · ${GUIDE - mg} mg to the usual 400`}</span></div>`;
}
// what the subtitle says depends on how the day is going
function subtitle(n, now) {
  const h = now.getHours();
  if (!n) return h < 11 ? `today's card is blank. Pour one.` : h < 17 ? `nothing yet? Bold.` : `a coffee-free day, so far.`;
  if (n === 1) return h < 10 ? `first stamp of the morning.` : `one stamp on today's card.`;
  if (n <= 3) return `stamps on today's card.`;
  if (n <= 5) return `that's a lot of stamps.`;
  return `are your hands okay?`;
}
// consecutive days with at least one cup, ending today (or yesterday, if today's card is still blank)
function streakNow() {
  const days = new Set(CUPS.map(e => dkey(e.at))); const d = new Date(); if (!days.has(dkey(d))) d.setDate(d.getDate() - 1);
  let s = 0; while (days.has(dkey(d))) { s++; d.setDate(d.getDate() - 1); } return s;
}
function longestStreak(cs) {
  const ks = [...new Set(cs.map(e => dkey(e.at)))].sort(); let best = 0, run = 0, prev = null;
  for (const k of ks) { const d = fromKey(k); run = prev && (d - prev) / 864e5 === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; } return best;
}
// a sticker never sits perfectly straight: a small tilt, always the same for the same cup
const tilt = id => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0; return ((Math.abs(h) % 9) - 4) * .9; };
// the rubber-stamp thunk (ElevenLabs, from the Twenty set)
const SFX = new Audio(BASE + 'assets/sfx/stamp.mp3'); SFX.preload = 'auto';
function sfx() { if (PREF.mute) return; try { SFX.currentTime = 0; SFX.volume = .55; SFX.play().catch(() => {}); } catch (e) {} if (navigator.vibrate) navigator.vibrate(12); }

screens.cal = ym => {
  const now = new Date(); let [y, m] = (ym || `${now.getFullYear()}-${now.getMonth() + 1}`).split('-').map(Number);
  const first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${m - 1}`, next = m === 12 ? `${y + 1}-1` : `${y}-${m + 1}`;
  const futureMonth = new Date(y, m, 1) > new Date(now.getFullYear(), now.getMonth() + 1, 1);
  let cells = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => `<div class="wd">${d}</div>`).join('');
  for (let i = 0; i < lead; i++) cells += '<div></div>';
  let total = 0; const filled = [];
  for (let d = 1; d <= days; d++) {
    const dt = new Date(y, m - 1, d), k = dkey(dt), cs = onDay(k); total += cs.length; filled[d] = cs.length > 0;
    const fut = dt > now && k !== todayKey();
    cells += `<a class="day ${cs.length ? 'f' : ''} ${k === todayKey() ? 'today' : ''} ${fut ? 'future' : ''}" href="#/day/${k}" style="${fut ? 'pointer-events:none' : ''}"><span class="n">${d}</span>${cs.length > 2 ? `<span class="more">${cs.length}</span>` : ''}<div class="cups">${cs.slice(0, 2).map(e => `<span style="display:block;transform:rotate(${tilt(e.id)}deg)">${cupPic(e, 44)}</span>`).join('')}</div></a>`;
  }
  // a "full week" stamp for every Monday-to-Sunday where each day had a cup
  const stamps = [];
  for (let d = 1 - lead; d <= days; d += 7) {
    const wk = Array.from({ length: 7 }, (_, i) => d + i);
    if (wk.every(x => x >= 1 && x <= days && filled[x] && new Date(y, m - 1, x) <= now)) stamps.push({ from: d, to: d + 6 });
  }
  return { bg: 'var(--tomato)', html: `
  <div class="top label on-tomato"><a href="#/cal/${prev}" aria-label="Previous month">${ICON.back}</a><span>${total} ${total === 1 ? 'stamp' : 'stamps'}</span><a href="#/cal/${next}" aria-label="Next month" style="${futureMonth ? 'visibility:hidden' : ''}">${ICON.next}</a></div>
  <div class="scroll" style="padding-bottom:20px">
    <div style="padding:6px 20px 14px" class="on-tomato"><div class="disp" style="font-size:58px">${MONTHS[m - 1]}</div><div class="serif" style="font-size:24px">punch card, ${y}</div></div>
    <div class="card" style="padding:12px 10px 12px"><div class="punch" id="punch">${cells}</div></div>
    <div style="padding:18px 20px 0"><a class="btn cream" href="#/month/${y}-${m}">The ${MONTHS[m - 1]} poster →</a></div>
  </div>${tabs('cal')}`,
  mount(el) {
    const grid = el.querySelector('#punch'); if (!stamps.length) return;
    const cellsEl = [...grid.querySelectorAll('.day')], card = grid.parentElement;
    stamps.forEach(s => {
      const row = cellsEl.filter((c, i) => i + 1 >= s.from && i + 1 <= s.to); if (!row.length) return;
      const a = row[0].getBoundingClientRect(), b = row[row.length - 1].getBoundingClientRect(), cr = card.getBoundingClientRect();
      const st = document.createElement('div'); st.className = 'stampmark'; st.style.fontSize = '22px';
      st.innerHTML = `Full week<small>${MONTHS[m - 1].slice(0, 3)} ${s.from}–${s.to}</small>`;
      card.appendChild(st);
      st.style.left = (a.left - cr.left + (b.right - a.left) / 2 - st.offsetWidth / 2) + 'px';
      st.style.top = (a.top - cr.top + a.height / 2 - st.offsetHeight / 2) + 'px';
    });
  } };
};

screens.day = k => {
  const d = fromKey(k), cs = onDay(k), isToday = k === todayKey();
  return { bg: 'var(--cream)', html: `
  <div class="top label"><a href="#/cal/${d.getFullYear()}-${d.getMonth() + 1}">${ICON.back} ${MONTHS[d.getMonth()].slice(0, 3)}</a><span>${cs.length} ${cs.length === 1 ? 'cup' : 'cups'}</span></div>
  <div class="scroll" style="position:relative">${RING('right:-30px;top:40px;width:190px;transform:rotate(18deg)')}
    <div style="padding:6px 20px 16px;position:relative"><div class="disp" style="font-size:52px">${fmtDay(d, { weekday: 'long' })}</div><div class="serif" style="font-size:26px;color:var(--tomato)">${fmtDay(d, { month: 'long', day: 'numeric', year: 'numeric' })}</div>${cs.length ? `<div style="margin-top:12px">${meter(mgDay(cs)).replace('class="meter', 'class="meter ink')}</div>` : ''}</div>
    ${cs.length ? cs.map(e => `<button class="entry" data-id="${e.id}"><div class="pic">${cupPic(e, 70)}</div><div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b style="font-size:17px">${esc(kindName(e))}</b><span class="label">${fmtTime(e.at)}</span></div><div class="mute" style="font-size:11px;margin-top:1px">${mgOf(e) ? `≈ ${mgOf(e)} mg` : 'decaf'}${e.strength && e.strength !== 'regular' ? ' · ' + STRENGTH.find(x => x[0] === e.strength)[1].toLowerCase() : ''}</div>${e.where ? `<div class="mute" style="font-size:12px;margin-top:2px">${esc(e.where)}</div>` : ''}${e.note ? `<div class="serif" style="font-size:18px;line-height:1.15;margin-top:4px">${esc(e.note)}</div>` : ''}</div></button>`).join('') : `<div class="serif mute" style="padding:30px 20px;font-size:22px">No stamps this day.</div>`}
    <div style="padding:18px 20px 24px"><button class="btn red" id="add">${ICON.plus} ${isToday ? 'Stamp a cup' : 'Add a cup to this day'}</button></div>
  </div>${tabs('cal')}`,
  mount(el) {
    el.querySelectorAll('[data-id]').forEach(b => b.onclick = () => logSheet(CUPS.find(e => e.id === b.dataset.id)));
    el.querySelector('#add').onclick = () => logSheet(null, isToday ? null : k);
  } };
};

screens.month = ym => {
  const now = new Date(); const [y, m] = (ym || `${now.getFullYear()}-${now.getMonth() + 1}`).split('-').map(Number);
  const cs = CUPS.filter(e => { const d = new Date(e.at); return d.getFullYear() === y && d.getMonth() === m - 1; });
  const st = monthStats(cs);
  const sz = cs.length > 60 ? 34 : cs.length > 30 ? 44 : 56;
  return { bg: 'var(--tomato)', html: `
  <div class="top label on-tomato"><a href="#/cal/${y}-${m}">${ICON.back} Punch card</a><span>${MONTHS[m - 1]} ${y}</span></div>
  <div class="scroll" id="poster" style="padding-bottom:22px">
    <div style="padding:6px 20px 14px" class="on-tomato"><div class="disp" style="font-size:96px">${cs.length} ${cs.length === 1 ? 'cup' : 'cups'}</div><div class="serif" style="font-size:30px">in ${MONTHS[m - 1]}.</div></div>
    <div class="card"><div style="display:flex;flex-wrap:wrap;align-items:flex-end;gap:4px 0">${cs.map(e => `<div style="height:${sz}px;width:${sz * .74}px;display:flex;justify-content:center;align-items:flex-end;transform:rotate(${tilt(e.id)}deg)">${cupPic(e, sz)}</div>`).join('') || '<div class="serif mute" style="font-size:20px">Nothing poured yet this month.</div>'}</div>
    ${cs.length ? `<div style="margin-top:14px">
      <div class="stat"><span>Your usual</span><b>${esc(st.fav[0])} <span class="mute" style="font-weight:600">× ${st.fav[1]}</span></b></div>
      ${st.place ? `<div class="stat"><span>Most poured at</span><b>${esc(st.place[0])}</b></div>` : ''}
      <div class="stat"><span>Biggest day</span><b>${fmtDay(fromKey(st.busy[0]), { weekday: 'short', month: 'short', day: 'numeric' })} · ${st.busy[1]} ${st.busy[1] === 1 ? 'cup' : 'cups'}</b></div>
      <div class="stat"><span>Earliest cup</span><b>${fmtTime(st.early.at)} · ${fmtDay(new Date(st.early.at), { month: 'short', day: 'numeric' })}</b></div>
      <div class="stat"><span>Days with coffee</span><b>${st.days} of ${new Date(y, m, 0).getDate()}</b></div>
      <div class="stat"><span>Caffeine, on coffee days</span><b>≈ ${Math.round(mgDay(cs) / Math.max(1, st.days))} mg a day</b></div>
      ${st.streak > 1 ? `<div class="stat"><span>Longest streak</span><b>${st.streak} days in a row</b></div>` : ''}
    </div>` : ''}</div>
    ${cs.length ? `<div style="padding:18px 20px 0"><button class="btn cream" id="save">Save the poster</button></div>` : ''}
  </div>${tabs('month')}`,
  mount(el) { const s = el.querySelector('#save'); if (s) s.onclick = () => savePoster(y, m, cs, st); } };
};
function monthStats(cs) {
  const count = f => { const c = {}; cs.forEach(e => { const v = f(e); if (v) c[v] = (c[v] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]; };
  return { fav: count(kindName), place: count(e => (e.where || '').trim()), busy: count(e => dkey(e.at)),
    early: cs.length ? cs.reduce((a, e) => { const t = new Date(e.at), mm = t.getHours() * 60 + t.getMinutes(); return mm < a.m ? { m: mm, e } : a; }, { m: 1e9 }).e : null,
    days: new Set(cs.map(e => dkey(e.at))).size, streak: longestStreak(cs) };
}

// ---------------- the stamp sheet ----------------
function logSheet(edit, dayKey) {
  const e = edit ? { ...edit } : { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: PREF.last || 'latte', at: null, where: '', note: '' };
  // photo state: the original (for re-cutting), the round version and the cutout
  let orig = null, round = edit && edit.kind === 'photo' && !edit.cut ? edit.photo : null, cut = edit && edit.kind === 'photo' && edit.cut ? edit.photo : null;
  let useCut = !!(edit && edit.cut);
  const when = e.at ? new Date(e.at) : dayKey ? fromKey(dayKey) : new Date();
  if (!e.at && dayKey) when.setHours(9, 0, 0, 0);
  const recents = [...new Set(CUPS.slice().reverse().map(c => (c.where || '').trim()).filter(Boolean))].slice(0, 4);
  const hhmm = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const w = document.createElement('div'); w.className = 'sheet-wrap';
  w.innerHTML = `<div class="scrim" data-close></div><div class="sheet"><div class="grab"></div><div class="in">
    <div style="display:flex;justify-content:space-between;align-items:baseline"><div class="disp" style="font-size:34px">${edit ? 'This cup' : "What's in the cup?"}</div>${edit ? '<button class="label" id="del" style="color:var(--tomato)">Delete</button>' : ''}</div>
    <div class="kinds" style="margin-top:14px">
      <button class="kind camera ${e.kind === 'photo' ? 'on' : ''}" data-k="photo"><div class="pic" id="campic">${ICON.cam}</div><span id="camlab">Your photo</span></button>
      ${KINDS.map(k => `<button class="kind ${e.kind === k.id ? 'on' : ''}" data-k="${k.id}"><div class="pic"><img src="${IMG}${k.id}.png" alt="" style="height:${Math.round(54 * (.55 + k.h * .45))}px"></div><span>${k.name}</span></button>`).join('')}
    </div>
    <div id="photo"></div>
    <input type="file" accept="image/*" id="file" hidden>
    <div class="field"><div class="label">Strength · <span id="mgnow"></span></div><div class="chips">${STRENGTH.map(([k, l]) => `<button class="chip ${(e.strength || 'regular') === k ? 'on' : ''}" data-str="${k}">${l}</button>`).join('')}</div></div>
    <label class="field"><div class="label">When</div><div style="display:flex;gap:10px;align-items:center"><input type="time" id="time" value="${hhmm(when)}" style="width:auto;font-size:17px;font-weight:700"><span class="mute" style="font-size:12px">${fmtDay(when, { weekday: 'short', month: 'short', day: 'numeric' })}</span></div>
      ${!edit && !dayKey ? `<div class="chips"><button class="chip on" data-ago="0">Now</button><button class="chip" data-ago="30">30 min ago</button><button class="chip" data-ago="60">1 hr ago</button><button class="chip" data-ago="120">2 hrs ago</button></div>` : ''}</label>
    <label class="field"><div class="label">Where</div><input id="where" value="${esc(e.where)}" placeholder="Home, the café on the corner…" autocomplete="off">
      ${recents.length ? `<div class="chips">${recents.map(r => `<button class="chip" data-where="${esc(r)}">${esc(r)}</button>`).join('')}</div>` : ''}</label>
    <label class="field"><div class="label">How was it</div><textarea id="note" rows="2" class="serif" style="font-size:19px" placeholder="One line.">${esc(e.note)}</textarea></label>
    <button class="btn red" id="save" style="margin-top:14px">${edit ? 'Save' : 'Stamp it'}</button>
  </div></div>`;
  $app.appendChild(w);
  const $ = s => w.querySelector(s);
  const close = () => w.remove();
  w.addEventListener('click', ev => { if (ev.target.closest('[data-close]')) close(); });
  const showMg = () => { const m = Math.round(baseMg(e) * STRENGTH.find(x => x[0] === (e.strength || 'regular'))[2]); $('#mgnow').textContent = m ? `≈ ${m} mg caffeine` : 'no caffeine'; };
  const pickKind = id => { e.kind = id; w.querySelectorAll('.kind').forEach(b => b.classList.toggle('on', b.dataset.k === id)); if (id !== 'photo') $('#photo').innerHTML = ''; else drawPhoto(); showMg(); };
  w.querySelectorAll('[data-str]').forEach(b => b.onclick = ev => { ev.preventDefault(); e.strength = b.dataset.str; w.querySelectorAll('[data-str]').forEach(x => x.classList.toggle('on', x === b)); showMg(); });

  // the photo panel: preview + "round photo" / "remove background"
  let busy = false;
  const current = () => useCut && cut ? cut : round;
  const outline = 'filter:drop-shadow(1px 0 0 #fff) drop-shadow(-1px 0 0 #fff) drop-shadow(0 1px 0 #fff) drop-shadow(0 -1px 0 #fff)';
  function drawPhoto(msg) {
    const blob = current(); if (!blob && !msg) { $('#photo').innerHTML = ''; return; }
    const url = blob ? URL.createObjectURL(blob) : '';
    const isCut = useCut && cut;
    $('#campic').innerHTML = blob ? (isCut ? `<img src="${url}" style="max-height:48px;max-width:50px;${outline}">` : `<img src="${url}" style="width:54px;height:54px;border-radius:50%;object-fit:cover">`) : ICON.cam;
    $('#camlab').textContent = blob ? 'Your cup' : 'Your photo';
    $('#photo').innerHTML = `<div class="photo">
      <div class="prev">${blob ? (isCut ? `<img class="cup" src="${url}" style="max-height:104px;max-width:104px">` : `<img class="snap" src="${url}" style="height:96px">`) : ''}${msg ? `<div class="busy">${msg}</div>` : ''}</div>
      <div><div class="label" style="margin-bottom:8px">Your cup as</div><div class="seg">
        <button data-mode="round" class="${!isCut ? 'on' : ''}">A round photo</button>
        <button data-mode="cut" class="${isCut ? 'on' : ''}">${cut ? 'A cut-out sticker' : 'Remove background'}</button>
        <button data-mode="new" style="border-style:dashed">Choose another photo</button></div></div></div>`;
    w.querySelectorAll('[data-mode]').forEach(b => b.onclick = async ev => {
      ev.preventDefault(); if (busy) return;
      if (b.dataset.mode === 'new') return $('#file').click();
      if (b.dataset.mode === 'round') { useCut = false; return drawPhoto(); }
      if (cut) { useCut = true; return drawPhoto(); }
      busy = true; drawPhoto(PREF.cutterReady ? 'Cutting out your cup…' : 'Cutting out your cup… the first time downloads the cutter (about 40 MB)');
      try { cut = await cutOut(orig || round); useCut = true; PREF.cutterReady = true; savePref(); drawPhoto(); }
      catch (err) { console.warn(err); useCut = false; drawPhoto(); toast("Couldn't cut that one out"); }
      busy = false;
    });
  }
  w.querySelectorAll('.kind').forEach(b => b.onclick = ev => { ev.preventDefault(); if (b.dataset.k === 'photo') { if (round || cut) pickKind('photo'); else $('#file').click(); } else pickKind(b.dataset.k); });
  $('#file').onchange = async () => {
    const f = $('#file').files[0]; if (!f) return; $('#file').value = '';
    orig = await fitImage(f, 1200, 'image/jpeg'); round = await squareCrop(orig); cut = null; useCut = false;
    pickKind('photo');
  };
  if (e.kind === 'photo') drawPhoto();
  showMg();
  w.querySelectorAll('[data-ago]').forEach(b => b.onclick = ev => { ev.preventDefault(); const d = new Date(Date.now() - b.dataset.ago * 6e4); $('#time').value = hhmm(d); w.querySelectorAll('[data-ago]').forEach(x => x.classList.toggle('on', x === b)); });
  w.querySelectorAll('[data-where]').forEach(b => b.onclick = ev => { ev.preventDefault(); $('#where').value = b.dataset.where; });
  if ($('#del')) { const del = $('#del'); del.onclick = async () => { if (!del.dataset.armed) { del.dataset.armed = 1; del.textContent = 'Tap again to delete'; return; } await delCup(e.id); close(); toast('Cup removed'); render(); }; }
  $('#save').onclick = async () => {
    if (busy) return;
    const [hh, mm] = $('#time').value.split(':').map(Number); const at = new Date(when); at.setHours(hh || 0, mm || 0, 0, 0);
    if (at > new Date() && dkey(at) === todayKey()) at.setTime(Date.now());
    const photo = current();
    const rec = { id: e.id, kind: e.kind === 'photo' && !photo ? (PREF.last || 'latte') : e.kind, at: at.getTime(), where: $('#where').value.trim(), note: $('#note').value.trim(), strength: e.strength || 'regular' };
    rec.mg = mgOf(rec);
    if (rec.kind === 'photo') { rec.photo = photo; rec.cut = !!(useCut && cut); }
    await putCup(rec); if (rec.kind !== 'photo') { PREF.last = rec.kind; savePref(); }
    close(); justAdded = rec.id; if (!edit) sfx();
    if (!edit && dkey(rec.at) === todayKey()) { if (location.hash !== '#/today') location.hash = '#/today'; else render(); toast(`${kindName(rec)} stamped`); } else render();
  };
}

// ---------------- images ----------------
const loadImg = blob => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(blob); });
async function fitImage(file, max, type) {
  const im = await loadImg(file), s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, type, .88));
}
async function squareCrop(blob) {
  const im = await loadImg(blob), s = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = 480;
  c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 480, 480);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .85));
}
// remove the background on the device (no upload), then trim, clean faint leftovers and size it like the built-in stickers
let remover = null;
async function cutOut(blob) {
  if (!remover) remover = (await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.6.0/+esm')).removeBackground;
  const out = await remover(blob, { output: { format: 'image/png' } });
  const im = await loadImg(out), c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4 + 3; if (px[i] < 48) px[i] = 0; else { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 <= x0 || y1 <= y0) throw new Error('nothing left after cutting');
  g.putImageData(d, 0, 0);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min(1, 520 / Math.max(w, h)), o = document.createElement('canvas');
  o.width = Math.round(w * s); o.height = Math.round(h * s); o.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, o.width, o.height);
  return new Promise(r => o.toBlob(r, 'image/png'));
}

// ---------------- poster (PNG) ----------------
async function savePoster(y, m, cs, st) {
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  await document.fonts.ready;
  g.fillStyle = '#E2553A'; g.fillRect(0, 0, W, H); g.fillStyle = '#F2ECDF'; g.textBaseline = 'top';
  g.font = '900 250px Archivo'; const t = `${cs.length} CUPS`; const sx = Math.min(.7, 940 / g.measureText(t).width);
  g.save(); g.scale(sx, 1); g.fillText(t, 70 / sx, 90); g.restore();
  g.font = 'italic 90px "Instrument Serif"'; g.fillText(`in ${MONTHS[m - 1]}.`, 74, 330);
  const cx = 50, cy = 480, cw0 = W - 100, chH = 1260;
  g.fillStyle = '#C4442B'; roundRect(g, cx, cy + 10, cw0, chH, 40); g.fill(); g.fillStyle = '#F7F1E6'; roundRect(g, cx, cy, cw0, chH, 40); g.fill();
  const load = src => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src; });
  const n = cs.length, cols = n > 60 ? 12 : n > 30 ? 9 : 7, cw = (cw0 - 80) / cols, ch = cw * 1.45;
  for (let i = 0; i < n; i++) {
    const e = cs[i], col = i % cols, row = Math.floor(i / cols), x = cx + 40 + col * cw, yb = cy + 40 + (row + 1) * ch;
    if (yb > cy + chH - 200) break;
    if (e.kind === 'photo' && e.photo && !e.cut) { const im = await load(photoUrl(e)); if (!im) continue; const d = cw * .82; g.save(); g.beginPath(); g.arc(x + cw / 2, yb - d / 2, d / 2, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(x + cw / 2, yb - d / 2, d / 2 - 5, 0, 7); g.clip(); g.drawImage(im, x + cw / 2 - d / 2, yb - d, d, d); g.restore(); continue; }
    const src = e.kind === 'photo' ? photoUrl(e) : IMG + (K[e.kind] || K.drip).id + '.png', hf = e.kind === 'photo' ? .82 : (K[e.kind] || K.drip).h;
    const im = await load(src); if (!im) continue;
    let h = ch * .9 * hf, w = h * im.width / im.height; if (w > cw * .98) { w = cw * .98; h = w * im.height / im.width; }
    g.drawImage(im, x + (cw - w) / 2, yb - h, w, h);
  }
  g.fillStyle = '#161616'; g.font = '700 34px Archivo';
  if (st.fav) g.fillText(`Your usual: ${st.fav[0]} × ${st.fav[1]}`, cx + 40, cy + chH - 150);
  g.font = '500 30px Archivo'; g.fillText(`${st.days} days with coffee${st.place ? ' · mostly at ' + st.place[0] : ''}`, cx + 40, cy + chH - 100);
  g.fillStyle = '#F2ECDF'; g.font = '800 26px Archivo'; g.textAlign = 'right'; g.fillText('CUPS', W - 70, H - 90);
  cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `cups-${y}-${String(m).padStart(2, '0')}.png`; a.click(); toast('Poster saved'); });
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// ---------------- demo data (?demo=1): a believable month and a half ----------------
async function seedDemo(keepReal) {
  if (keepReal) await tx('readwrite', st => CUPS.filter(e => /^d/.test(e.id)).forEach(e => st.delete(e.id)));   // the sample button keeps cups the visitor already stamped
  else await tx('readwrite', st => st.clear());
  let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const now = new Date(), start = new Date(now.getFullYear(), now.getMonth() - 1, 8);
  const places = ['Home', 'Home', 'Home', 'The corner café', 'Office kitchen', 'Blue door bakery'];
  const notes = ['', '', '', 'Perfect.', 'A little burnt.', 'Needed this.', 'Too sweet, still finished it.', 'Best one this week.', ''];
  const recs = [];
  for (let d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
    const wk = d.getDay() === 0 || d.getDay() === 6, n = R() < .07 ? 0 : wk ? 1 + (R() < .5 ? 1 : 0) : 1 + Math.floor(R() * 3.2);
    for (let j = 0; j < n; j++) {
      const at = new Date(d); at.setHours(7 + j * 3 + Math.floor(R() * 2), Math.floor(R() * 60), 0, 0);
      if (at > now) continue;
      const kind = j === 0 ? (wk ? 'pourover' : R() < .6 ? 'latte' : 'flatwhite') : pick(R, j === 2 ? ['coldbrew', 'icedlatte', 'togo', 'americano'] : ['cortado', 'espresso', 'americano', 'drip', 'cappuccino', 'togo', 'matcha', 'mocha', 'olla']);
      recs.push({ id: 'd' + at.getTime().toString(36) + j, kind, at: at.getTime(), where: j === 0 ? (wk ? 'Home' : pick(R, places)) : pick(R, places), note: pick(R, notes) });
    }
  }
  await tx('readwrite', st => recs.forEach(r => st.put(r)));
}
const pick = (R, a) => a[Math.floor(R() * a.length)];


// ---------------- friends (Supabase) ----------------
// Local-first: cups are saved on the phone, then copied up when you're signed in. Friends see kind, time and caffeine only.
const SBC = window.CUPS_SUPABASE || {};
const online = () => !!(SBC.url && SBC.anonKey);
let sb = null, ME = null, FRIENDS = null;
async function supa() {
  if (!online()) return null;
  if (!sb) { const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm'); sb = createClient(SBC.url, SBC.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'cups.auth' } }); }
  return sb;
}
async function uid() { const c = await supa(); if (!c) return null; const { data } = await c.auth.getSession(); return data.session ? data.session.user.id : null; }
const remote = e => ({ id: e.id, at: new Date(e.at).toISOString(), kind: e.kind, mg: mgOf(e) });
async function pushCup(e) {
  try { if (!(await uid())) return; const { error } = await sb.from('cups').upsert(remote(e)); if (error) throw error; }
  catch (err) { (PREF.outbox ||= []).push({ op: 'put', id: e.id }); savePref(); }
}
async function unpushCup(id) {
  try { if (!(await uid())) return; const { error } = await sb.from('cups').delete().eq('id', id); if (error) throw error; }
  catch (err) { (PREF.outbox ||= []).push({ op: 'del', id }); savePref(); }
}
// copy everything up (first sign-in) and replay anything that failed while offline
async function syncAll() {
  if (!(await uid())) return;
  for (let i = 0; i < CUPS.length; i += 200) { const { error } = await sb.from('cups').upsert(CUPS.slice(i, i + 200).map(remote)); if (error) return; }
  const dels = (PREF.outbox || []).filter(o => o.op === 'del').map(o => o.id);
  if (dels.length) await sb.from('cups').delete().in('id', dels);
  PREF.outbox = []; savePref();
}
async function loadMe() { const id = await uid(); if (!id) { ME = null; return null; } const { data } = await sb.from('profiles').select('*').eq('id', id).single(); ME = data; return ME; }
async function loadFriends() {
  const id = await uid(); if (!id) return [];
  const { data: fr } = await sb.from('friendships').select('friend_id').eq('user_id', id);
  const ids = (fr || []).map(f => f.friend_id); if (!ids.length) return (FRIENDS = []);
  const since = new Date(); since.setDate(since.getDate() - 40); since.setHours(0, 0, 0, 0);
  const [{ data: ps }, { data: cs }] = await Promise.all([sb.from('profiles').select('id,name').in('id', ids), sb.from('cups').select('user_id,at,kind,mg').in('user_id', ids).gte('at', since.toISOString()).order('at')]);
  return (FRIENDS = (ps || []).map(p => ({ ...p, cups: (cs || []).filter(c => c.user_id === p.id).map(c => ({ ...c, at: Date.parse(c.at), id: p.id + c.at })) })));
}
const friendStreak = cups => { const days = new Set(cups.map(c => dkey(c.at))); const d = new Date(); if (!days.has(dkey(d))) d.setDate(d.getDate() - 1); let s = 0; while (days.has(dkey(d))) { s++; d.setDate(d.getDate() - 1); } return s; };
// ?friends=demo: sample friends, for screenshots before the backend exists
const DEMO_FRIENDS = () => { const t = new Date(); const at = (h, m) => { const d = new Date(t); d.setHours(h, m, 0, 0); return d.getTime(); };
  return [{ id: 'f1', name: 'Mara', cups: [{ kind: 'flatwhite', at: at(7, 10), mg: 130 }, { kind: 'cortado', at: at(11, 5), mg: 126 }, { kind: 'coldbrew', at: at(15, 40), mg: 200 }], streak: 23 },
          { id: 'f2', name: 'Theo', cups: [{ kind: 'matcha', at: at(9, 0), mg: 70 }], streak: 4 },
          { id: 'f3', name: 'Jo', cups: [{ kind: 'espresso', at: at(6, 45), mg: 63 }, { kind: 'espresso', at: at(8, 20), mg: 63 }, { kind: 'drip', at: at(10, 0), mg: 145 }, { kind: 'togo', at: at(13, 30), mg: 190 }, { kind: 'americano', at: at(16, 0), mg: 126 }], streak: 61 },
          { id: 'f4', name: 'Sam', cups: [], streak: 0 }]; };

screens.friends = () => {
  const demo = new URLSearchParams(location.search).get('friends') === 'demo' || (PREF.sample && !online());
  const head = `<div class="top label on-tomato"><span>Friends</span><span>${demo ? 'sample' : ''}</span></div>`;
  if (!online() && !demo) return { bg: 'var(--tomato)', html: `${head}
    <div class="scroll" style="padding-bottom:20px"><div style="padding:10px 20px 18px" class="on-tomato"><div class="disp" style="font-size:78px">Coffee<br>friends</div><div class="serif" style="font-size:24px;margin-top:6px">see who's on cup three.</div></div>
    <div class="card"><span class="hole"></span><div class="disp" style="font-size:24px">Almost ready</div><p style="font-size:14px;line-height:1.5;margin-top:10px">Friends need Cups' online home to be switched on. Until then, every cup stays right here on your phone.</p></div></div>${tabs('friends')}` };
  return { bg: 'var(--tomato)', html: `${head}<div class="scroll" id="fr" style="padding-bottom:20px"><div style="padding:10px 20px 18px" class="on-tomato"><div class="disp" style="font-size:78px">Coffee<br>friends</div><div class="serif" style="font-size:24px;margin-top:6px">see who's on cup three.</div></div><div id="frbody"><div class="card"><span class="serif mute" style="font-size:18px">Pouring…</span></div></div></div>${tabs('friends')}`,
    async mount(el) {
      const body = el.querySelector('#frbody');
      if (demo) { ME = { name: 'You', code: 'K7Q2XD', widget_key: '00000000-demo-key' }; return drawFriends(body, DEMO_FRIENDS(), true); }
      if (!(await uid())) return drawSignIn(body);
      await loadMe(); syncAll(); const list = await loadFriends();
      drawFriends(body, list.map(f => ({ ...f, cups: f.cups.filter(c => dkey(c.at) === todayKey()), streak: friendStreak(f.cups) })), false);
    } };
};
function drawSignIn(body, email) {
  body.innerHTML = `<div class="card"><span class="hole"></span><div class="disp" style="font-size:26px">${email ? 'Check your email' : 'Sign in'}</div>
    <p style="font-size:13px;line-height:1.5;margin-top:8px" class="mute">${email ? `We sent a 6-digit code to <b>${esc(email)}</b>.` : `No password. We email you a 6-digit code. Friends see your cups and caffeine, never your photos, places or notes.`}</p>
    <label class="field"><div class="label">${email ? 'Code' : 'Email'}</div><input id="in" ${email ? 'inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"' : 'type="email" autocomplete="email" placeholder="you@example.com"'}></label>
    <div id="err" style="color:var(--tomato);font-size:12px;min-height:16px;margin-top:6px"></div>
    <button class="btn red" id="go" style="margin-top:6px">${email ? 'Sign in' : 'Email me a code'}</button>${email ? '<button class="label" id="back" style="margin-top:12px;text-decoration:underline">Use a different email</button>' : ''}</div>`;
  const go = body.querySelector('#go'), inp = body.querySelector('#in'), err = body.querySelector('#err');
  go.onclick = async () => {
    const v = inp.value.trim(); if (!v) return; go.disabled = true; err.textContent = '';
    try {
      if (!email) { const { error } = await sb.auth.signInWithOtp({ email: v, options: { shouldCreateUser: true } }); if (error) throw error; drawSignIn(body, v); }
      else { const { error } = await sb.auth.verifyOtp({ email, token: v, type: 'email' }); if (error) throw error; toast('Signed in'); render(); }
    } catch (e) { err.textContent = e.message || 'Something went wrong'; go.disabled = false; }
  };
  const back = body.querySelector('#back'); if (back) back.onclick = () => drawSignIn(body);
}
function drawFriends(body, list, demo) {
  const mine = onDay(todayKey()), myMg = mgDay(mine);
  const row = (name, cups, mg, streak, you, id) => `<div class="card friend ${you ? 'you' : ''}" style="margin-top:12px"><span class="hole"></span>
    <div class="hd"><span class="disp" style="font-size:26px">${esc(name)}${you ? ' <span class="serif" style="font-size:16px;text-transform:none">(you)</span>' : ''}</span><span class="label mute">${streak > 1 ? `<span class="streak">${streak}-day streak</span>` : ''}${cups.length} ${cups.length === 1 ? 'cup' : 'cups'}</span></div>
    <div class="frcups">${cups.length ? cups.map(c => `<span style="transform:rotate(${tilt(String(c.at))}deg)">${cupPic({ kind: K[c.kind] ? c.kind : 'drip', id: c.at }, 46)}</span>`).join('') : `<span class="serif mute" style="font-size:16px">no coffee yet today</span>`}</div>
    ${meter(mg).replace('class="meter', 'class="meter ink')}
    ${!you && !demo ? `<button class="label unf" data-id="${id}" style="margin-top:8px;color:var(--mute)">Unfriend</button>` : ''}</div>`;
  const ranked = list.map(f => ({ ...f, mg: f.cups.reduce((a, c) => a + (c.mg || 0), 0) })).sort((a, b) => b.mg - a.mg);
  body.innerHTML = `
    ${row(ME.name, mine, myMg, streakNow(), true)}
    ${ranked.map(f => row(f.name, f.cups, f.mg, f.streak || 0, false, f.id)).join('') || `<div class="card" style="margin-top:12px"><span class="serif mute" style="font-size:18px">No friends yet. Send them your code.</span></div>`}
    <div class="card" style="margin-top:12px"><div class="label">Your invite code</div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px"><span class="disp code" style="font-size:44px;letter-spacing:.06em">${esc(ME.code)}</span><button class="chip" id="copy">Copy</button></div>
      <label class="field"><div class="label">Add a friend by their code</div><input id="fcode" maxlength="6" placeholder="ABC123" style="text-transform:uppercase;letter-spacing:.1em"></label>
      <div id="ferr" style="color:var(--tomato);font-size:12px;min-height:16px;margin-top:6px"></div>
      <button class="btn" id="add">Add friend</button></div>
    <div class="card" style="margin-top:12px"><div class="label">Your name</div><label class="field" style="margin-top:6px"><input id="nm" value="${esc(ME.name)}" maxlength="40"></label>
      <div class="label" style="margin-top:14px">Widget key</div><p class="mute" style="font-size:12px;line-height:1.45;margin-top:4px">Paste this into the Cups widget so it can show you and your friends. Keep it to yourself.</p>
      <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><code style="font-size:10px;flex:1;word-break:break-all">${esc(ME.widget_key)}</code><button class="chip" id="wk">Copy</button></div>
      ${demo ? '' : '<button class="label" id="out" style="margin-top:14px;text-decoration:underline">Sign out</button>'}</div>`;
  const $ = s => body.querySelector(s);
  $('#copy').onclick = () => { navigator.clipboard?.writeText(ME.code); toast('Code copied'); };
  $('#wk').onclick = () => { navigator.clipboard?.writeText(ME.widget_key); toast('Widget key copied'); };
  if (demo) return;
  $('#add').onclick = async () => { const v = $('#fcode').value.trim(); if (!v) return; $('#ferr').textContent = ''; const { data, error } = await sb.rpc('add_friend', { friend_code: v }); if (error) { $('#ferr').textContent = error.message; return; } toast(`${data.name} added`); render(); };
  $('#nm').onchange = async () => { const v = $('#nm').value.trim(); if (!v) return; await sb.from('profiles').update({ name: v }).eq('id', ME.id); toast('Name saved'); };
  $('#out').onclick = async () => { await sb.auth.signOut(); ME = null; render(); };
  body.querySelectorAll('.unf').forEach(b => b.onclick = async () => { if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again to unfriend'; return; } await sb.rpc('remove_friend', { friend: b.dataset.id }); render(); });
}

// ---------------- router ----------------
function render() {
  const [route, arg] = location.hash.replace(/^#\/?/, '').split('/');
  const map = { today: screens.today, cal: () => screens.cal(arg), day: () => screens.day(arg || todayKey()), month: () => screens.month(arg), friends: screens.friends };
  const fn = map[route]; if (!fn) { location.hash = '#/today'; return; }
  const sc = fn();
  $app.innerHTML = `<section class="scr" style="background:${sc.bg}">${sc.html}</section>`;
  $app.style.background = sc.bg;
  document.querySelector('meta[name=theme-color]').content = sc.bg.includes('cream') ? '#F2ECDF' : '#E2553A';
  if (sc.mount) sc.mount($app.firstElementChild);
}
addEventListener('hashchange', render);
(async () => {
  db = await idb();
  if (new URLSearchParams(location.search).get('demo')) await seedDemo();
  await loadAll();
  if (!location.hash) location.hash = '#/today'; else render();
  if (online()) uid().then(u => u && syncAll()).catch(() => {});
})();
})();
