'use strict';
const $ = i => document.getElementById(i), N = window.Native;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const KEY = 'mybreath1';
const FRESH = {fav:[], custom:[], log:[], holds:[], done:[], ok:{}, mix:{surf:.5}, bi:{beat:0, tone:180, vol:.5}, sesSound:true, cue:'chime', cueVol:.6, voice:false, haptic:true, mins:{}, opt:{}, off:0, upd:true, rem:[]};
const clone = x => JSON.parse(JSON.stringify(x));
let D = clone(FRESH);
try { D = Object.assign(clone(FRESH), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };
const I = {
  tide:'<path d="M3 15c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 20c3 0 3-2 6-2s3 2 6 2 3-2 6-2M7 9a5 5 0 0 1 10 0"/>', hold:'<circle cx="12" cy="13" r="8"/><path d="M12 13V8M9 2h6"/>', sound:'<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>',
  learn:'<path d="M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14"/>', prog:'<path d="M4 20V12M10 20V5M16 20v-9M21 20H3"/>', heart:'<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>',
  back:'<path d="M15 5l-7 7 7 7"/>', gear:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>', up:'<path d="M12 19V5M6 11l6-6 6 6"/>'};
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const all = () => [...D.custom, ...PATTERNS], find = id => all().find(p => p.id === id);
const mmss = s => (s = Math.max(0, Math.floor(s)), (s/60|0) + ':' + String(s%60).padStart(2,'0'));
const day = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const ago = n => { const d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate() - n); return d; };
const NAME = {in:'Breathe in', hold:'Hold', out:'Breathe out', rest:'Rest empty'};
const n1 = x => +(+x).toFixed(1);
const opts = p => ({n:p.n, pace:1, hold:0, ...D.opt[p.id]}); // breaths, pace multiplier, hold seconds (0 = until tapped)
function counts(p) {
  if (p.type === 'rounds') { const o = opts(p); return `${o.n} breaths, then ${o.hold ? 'a ' + o.hold + '-second' : 'an open'} hold`; }
  if (p.steps.length > 6) return p.id === 'unblock' ? 'Short pause, then calm breaths' : 'Quick bursts, slow recovery';
  if (p.id === '478') return 'In 4, hold 7, out 8';
  const f = a => a.filter(s => s[1]).map(s => n1(s[1])).join('-');
  return p.ramp ? `${f(p.steps)}, easing to ${f(p.ramp)}` : f(p.steps);
}

// ---------- views ----------
let view = 'home', arg = null, goal = '', q = '', B = null, holdKind = 'pause', T = null, undo = null, upd = '';
const TABS = [['home','Breathe','tide'],['hold','Hold','hold'],['sounds','Sounds','sound'],['learn','Learn','learn'],['prog','Progress','prog']];
const parent = {pattern:'home', build:'home', lesson:'learn', settings:'prog'};
function go(v, a = null) { if (T) clearInterval(T.iv), T = null, N?.keepOn(false); view = v; arg = a; draw(); scrollTo(0, 0); }
const row = p => `<div class="row"><button data-a="open" data-id="${esc(p.id)}"><b>${esc(p.name)}</b><small>${esc(counts(p))}</small></button><button class="ic fav ${D.fav.includes(p.id) ? 'on' : ''}" data-a="fav" data-id="${esc(p.id)}" aria-pressed="${D.fav.includes(p.id)}" aria-label="Favourite ${esc(p.name)}">${ic('heart')}</button></div>`;
const chips = (list, cur, a) => `<div class="chips">${list.map(([k, t]) => `<button data-a="${a}" data-id="${esc(k)}" class="${String(k) === String(cur) ? 'on' : ''}" aria-pressed="${String(k) === String(cur)}">${esc(t)}</button>`).join('')}</div>`;
const head = (t, extra = '') => `<div class="top"><button class="ic back" data-a="back" aria-label="Back">${ic('back')}</button>${extra}</div><h1>${esc(t)}</h1>`;
const tog = (k, t, s = '') => `<label class="set"><span>${t}${s ? `<br><small>${s}</small>` : ''}</span><input type="checkbox" data-set="${k}" ${D[k] ? 'checked' : ''}></label>`;
function list() {
  const m = p => (!goal || (p.goals || []).includes(goal)) && (!q || (p.name + ' ' + (p.about || '') + ' ' + (p.goals || []).join(' ')).toLowerCase().includes(q.toLowerCase()));
  const a = all().filter(m), f = a.filter(p => D.fav.includes(p.id)), c = a.filter(p => p.custom && !D.fav.includes(p.id)), r = a.filter(p => !p.custom && !D.fav.includes(p.id));
  return (f.length ? '<h2>Favourites</h2>' + f.map(row).join('') : '') + (c.length ? '<h2>Your patterns</h2>' + c.map(row).join('') : '') + (r.length ? `<h2>${goal ? GOALS[goal] : 'All patterns'}</h2>` + r.map(row).join('') : '') || '<p class="dim">Nothing matches. Try another word, or build your own pattern.</p>';
}
const V = {
  home() {
    const h = new Date().getHours(), [hi, id] = h < 5 ? ['Still awake?', 'wind'] : h < 11 ? ['Start the day', 'bright'] : h < 17 ? ['Find your footing', 'box'] : h < 21 ? ['Let the day go', 'long'] : ['Ready for sleep', '478'], p = find(id);
    return `<div class="hero"><h1>${hi}</h1><div class="sea"><div><b>${p.name}</b>${counts(p)}, ${D.mins[id] || p.min} min</div><button class="go" data-a="open" data-id="${id}">Begin</button></div></div>
    ${upd ? `<div class="warn top"><span><b>Version ${esc(upd)} is ready</b><br><small>Your history stays put.</small></span><button class="go" data-a="upinst">Install</button></div>` : ''}${chips([['','Everything'], ...Object.entries(GOALS)], goal, 'goal')}<input type="search" id="q" placeholder="Search patterns" aria-label="Search patterns" value="${esc(q)}"><div id="list">${list()}</div><p style="margin-top:22px"><button class="alt wide" data-a="new">Build your own pattern</button></p>`;
  },
  pattern() {
    const p = find(arg); if (!p) return V.home(); const r = p.type === 'rounds', cur = D.mins[p.id] || (r ? p.rounds : p.min);
    const st = r ? [['in',2],['out',2],['in',2],['out',2],['in',2],['out',2],['rest',9,'hold'],['in',2],['hold',4]] : p.steps;
    return head(p.name, `<span>${p.custom ? `<button data-a="edit" data-id="${esc(p.id)}">Edit</button>` : `<button data-a="copy" data-id="${esc(p.id)}" ${r ? 'hidden' : ''}>Customise</button>`}</span>`) +
    `<p class="dim" style="margin-top:6px">${esc(counts(p))}</p><div class="steps ${st.length > 6 ? 'many' : ''}" role="img" aria-label="${esc(counts(p))}">${st.map(s => `<i class="${s[0]}" style="flex:${s[1]}">${n1(s[1])}</i>`).join('')}</div>
    <p>${esc(p.about || 'Your own pattern.')}</p>${p.tip ? `<p><b>Tip:</b> ${esc(p.tip)}</p>` : ''}
    ${!r && p.steps.some(s => s[2]) && p.steps.length <= 12 ? `<p class="dim">${p.steps.map((s, i) => `${i+1}. ${esc(s[2] || NAME[s[0]])} for ${n1(s[1])}s`).join('<br>')}</p>` : ''}
    ${p.warn ? `<div class="warn">${esc(p.warn)}${D.ok[p.id] ? '' : `<label><input type="checkbox" id="okbox">I understand</label>`}</div>` : ''}
    <h2>${r ? 'Rounds' : 'Minutes'}</h2>${chips((r ? [1,2,3,4,5,6,7,8,9,10] : [...new Set([1,3,5,10,15,20,30,p.min])].sort((a,b) => a-b)).map(x => [x, x]), cur, 'mins')}${r ? `<h2>Breaths each round</h2>${chips(p.ns.map(x => ['n:' + x, x]), 'n:' + opts(p).n, 'opt')}<h2>Breathing pace</h2>${chips([['pace:1.3','Slower'],['pace:1','Steady'],['pace:0.8','Faster']], 'pace:' + opts(p).pace, 'opt')}<h2>Hold length</h2>${chips([['hold:0','Until I tap'], ...[30,60,90,120,150,180].map(x => ['hold:' + x, mmss(x)])], 'hold:' + opts(p).hold, 'opt')}<p class="dim">Pick a set length to go hands-free or lock the phone. It is a ceiling, not a target: breathe whenever you need to.</p>` : ''}
    <button class="go wide" data-a="start">Begin</button>
    <h2>During this session</h2>${tog('sesSound','Play my sound mix','Set it up under Sounds')}${tog('voice','Speak each step')}${tog('haptic','Vibrate on each step')}
    <label class="set">Breath cue<select data-set="cue">${[['chime','Chimes'],['swell','Breath sound'],['off','None']].map(([k,t]) => `<option value="${k}" ${D.cue===k?'selected':''}>${t}</option>`).join('')}</select></label>`;
  },
  build() {
    const c = [...new Set(B.steps.map(s => s[0]))], tot = B.steps.reduce((a, s) => a + +s[1], 0);
    return head(B.isNew ? 'New pattern' : 'Edit pattern') + `<h2>Name</h2><input type="text" id="bname" maxlength="40" value="${esc(B.name)}" placeholder="My pattern"><h2>Steps</h2>
    ${B.steps.map((s, i) => `<div class="edit"><select data-b="${i},0" aria-label="Step ${i+1} type">${Object.entries(NAME).map(([k,t]) => `<option value="${k}" ${s[0]===k?'selected':''}>${k==='hold'?'Hold full':t}</option>`).join('')}</select><input type="number" inputmode="decimal" min="0.5" max="120" step="0.5" value="${n1(s[1])}" data-b="${i},1" aria-label="Step ${i+1} seconds"><button class="ic" data-a="bup" data-id="${i}" aria-label="Move step ${i+1} up" ${i?'':'disabled style="opacity:.25"'}>${ic('up')}</button><button class="ic" data-a="bdel" data-id="${i}" aria-label="Remove step ${i+1}">${ic('x')}</button><input type="text" maxlength="50" value="${esc(s[2]||'')}" placeholder="Own wording (optional)" data-b="${i},2" aria-label="Step ${i+1} wording"></div>`).join('')}
    <p style="margin-top:12px"><button class="alt" data-a="badd">Add a step</button> <small id="btot">One cycle: ${n1(tot)} seconds</small></p>
    <h2>Good for</h2>${chips(Object.entries(GOALS), B.goals[0], 'bgoal')}<h2>Notes</h2><input type="text" id="babout" maxlength="300" value="${esc(B.about||'')}" placeholder="What it is for, how it feels">
    <p style="margin-top:20px"><button class="go wide" data-a="bsave">Save pattern</button></p>${B.isNew ? '' : `<button class="wide" style="text-align:center" data-a="bkill">Delete this pattern</button>`}`;
  },
  hold() {
    const pts = D.holds.filter(h => h.k === holdKind), best = Math.max(0, ...pts.map(h => h.s));
    const txt = {pause:'Breathe normally for a minute. After an ordinary breath out, start the timer, and stop at the first clear urge to breathe. Your next breath should be calm. This gauges everyday comfort, not willpower.', full:'Take one comfortable full breath in, start the timer, and stop well before it becomes a struggle. Sit or lie down.', rounds:'Holds from Ice Breathing and Gentle rounds are saved here for you.'}[holdKind];
    return `<h1>Breath hold</h1>${chips([['pause','Comfortable pause'],['full','Full breath'],['rounds','From rounds']], holdKind, 'hk')}<p>${txt}</p>
    ${holdKind === 'rounds' ? '' : `<div class="big" id="sw">0:00.0</div><button class="go wide" data-a="sw" id="swb">Start hold</button><p class="dim" style="margin-top:12px">Never in water, while driving or standing. Skip this if you are pregnant or have a heart, lung or seizure condition.</p>`}
    <h2>${pts.length ? 'Best so far: ' + n1(best) + ' seconds' : 'Your results'}</h2>${chart(pts)}
    ${pts.map(h => h).reverse().slice(0, 12).map(h => `<div class="row"><div class="g">${n1(h.s)} seconds<br><small>${when(h.t)}</small></div><button class="ic" data-a="hdel" data-id="${h.t}" aria-label="Delete result">${ic('x')}</button></div>`).join('')}`;
  },
  sounds() {
    return `<div class="top"><h1>Sounds</h1><button class="go" data-a="play">${Snd.playing ? 'Stop' : 'Play'}</button></div><p class="dim" style="margin-top:8px">Mix anything with anything. This mix also plays during sessions. ${N ? 'It keeps playing when you lock the phone.' : ''}</p>
    ${chips(MIXES.map((m, i) => [i, m[0]]), -1, 'mixset')}${SOUNDS.map(([k, t]) => `<label class="set"><span style="width:44%">${t}</span><input type="range" min="0" max="1" step=".05" value="${D.mix[k]||0}" data-mix="${k}" aria-label="${t} volume"></label>`).join('')}
    <h2>Stop after</h2>${chips([[0,'Never'],[15,'15 min'],[30,'30 min'],[60,'1 hour'],[120,'2 hours']], D.off, 'off')}<h2>Binaural beat</h2><p class="dim">Each ear gets a slightly different tone and you hear a slow pulse between them. Headphones are required. The research on effects is mixed, so go by whether you like it.</p>
    ${chips([[0,'Off'], ...BEATS.map(b => [b[1], `${b[0]} ${b[1]} Hz`])], D.bi.beat, 'beat')}
    ${[['beat','Beat',0,40,.5,' Hz'],['tone','Tone',80,400,5,' Hz'],['vol','Volume',0,1,.05,'']].map(([k,t,a,b,s,u]) => `<label class="set"><span style="width:44%">${t} <small id="bi_${k}">${u ? D.bi[k] + u : ''}</small></span><input type="range" min="${a}" max="${b}" step="${s}" value="${D.bi[k]}" data-bi="${k}" aria-label="${t}"></label>`).join('')}`;
  },
  learn() { return `<h1>Seven days of breathing basics</h1><p class="dim" style="margin-top:8px">One short read and one practice a day. ${D.done.length ? `${D.done.length} of 7 done.` : 'Go at your own pace.'}</p>${LESSONS.map((l, i) => `<div class="row"><button data-a="lesson" data-id="${i}"><b>${l.t}</b><small>Day ${i+1}, with ${find(l.p).name}${D.done.includes(i) ? ', done' : ''}</small></button></div>`).join('')}<p class="dim" style="margin-top:22px">My Breath is for general wellbeing. It does not diagnose or treat anything, and it is no replacement for medical care.</p>`; },
  lesson() { const l = LESSONS[arg]; return head(l.t) + `<p class="dim">Day ${+arg+1} of 7</p>${l.b.map(x => `<p>${x}</p>`).join('')}<p style="margin-top:22px"><button class="go wide" data-a="open" data-id="${l.p}">Practise ${find(l.p).name}</button></p><button class="alt wide" data-a="ldone">${D.done.includes(+arg) ? 'Mark as not done' : 'Mark as done'}</button>`; },
  prog() {
    const by = {}; D.log.forEach(l => { const k = day(l.t); by[k] = (by[k]||0) + l.s; });
    let s = 0, i = by[day()] ? 0 : 1; while (by[day(ago(i))]) s++, i++;
    const d = Array.from({length:14}, (_, i) => ago(13 - i)), v = d.map(x => (by[day(x)]||0)/60), mx = Math.max(5, ...v), wk = v.slice(7).reduce((a,b) => a+b, 0);
    return `<div class="top"><h1>Progress</h1><button class="ic" data-a="settings" aria-label="Settings">${ic('gear')}</button></div>
    <div class="nums"><div><b>${s}</b>day streak</div><div><b>${Math.round(wk)}</b>min in 7 days</div><div><b>${D.log.length}</b>sessions</div></div><h2>Minutes, last 14 days</h2>
    <div class="bars">${v.map((x, i) => `<div class="${i===13?'t':''}" title="${Math.round(x)} min">${x ? Math.max(1, Math.round(x)) : ''}<i style="height:${x/mx*72}%"></i>${'SMTWTFS'[d[i].getDay()]}</div>`).join('')}</div>
    <h2>Sessions</h2>${D.log.length ? D.log.slice(-40).reverse().map(l => `<div class="row"><div class="g"><b>${esc(l.n)}</b><small>${when(l.t)}, ${mmss(l.s)}</small></div><button class="ic" data-a="ldel" data-id="${l.t}" aria-label="Delete session">${ic('x')}</button></div>`).join('') : '<p class="dim">Your first session will show up here.</p>'}`;
  },
  settings() {
    return head('Settings') + `<h2>Cues</h2>${tog('voice','Speak each step')}${tog('haptic','Vibrate on each step')}<label class="set"><span style="width:44%">Cue volume</span><input type="range" min="0" max="1" step=".05" value="${D.cueVol}" data-set="cueVol"></label>
    <h2>Daily reminders</h2>${N ? D.rem.map((r, i) => `<div class="set"><input type="time" value="${r}" data-rem="${i}" aria-label="Reminder time" style="width:160px"><button class="ic" data-a="rdel" data-id="${i}" aria-label="Remove reminder">${ic('x')}</button></div>`).join('') + (D.rem.length < 6 ? '<p style="margin-top:12px"><button class="alt" data-a="radd">Add a reminder</button></p>' : '') + '<small>Android may deliver these a few minutes late to save battery.</small>' : '<p class="dim">Reminders work in the installed Android app.</p>'}
    <h2>Your data</h2><p>Your history and settings stay on this device.${N ? ' The app only goes online to look for updates.' : ''}</p><p><button class="alt" data-a="exp">Save a backup</button> <button class="alt" data-a="imp">Restore a backup</button></p><input type="file" id="file" accept=".json,application/json" hidden>
    ${N ? `<h2>Updates</h2>${tog('upd','Get updates automatically','Checks GitHub and downloads new versions')}<p style="margin-top:12px">${upd ? `<button class="go" data-a="upinst">Install version ${esc(upd)}</button>` : '<button class="alt" data-a="upchk">Check now</button>'} <small>You have version ${esc(N.version())}</small></p>` : ''}`;
  }
};
const when = t => new Date(+t).toLocaleString([], {weekday:'short', day:'numeric', month:'short', hour:'numeric', minute:'2-digit'});
function chart(p) {
  p = p.slice(-30); if (p.length < 2) return `<p class="dim">${p.length ? 'One more result and your chart begins.' : 'Results appear here as a chart.'}</p>`;
  const W = 340, H = 150, m = Math.max(...p.map(x => x.s)) * 1.15, X = i => 34 + i * (W - 46) / (p.length - 1), Y = s => H - 22 - s / m * (H - 34);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hold times, latest ${n1(p.at(-1).s)} seconds" style="width:100%"><g stroke="var(--line)" stroke-width="1"><path d="M34 ${Y(0)}H${W-6}M34 ${Y(m/2)}H${W-6}"/></g><g fill="var(--dim)" stroke="none" font-size="12"><text x="2" y="${Y(0)+4}">0s</text><text x="2" y="${Y(m/2)+4}">${Math.round(m/2)}s</text><text x="34" y="${H-4}">${new Date(p[0].t).toLocaleDateString([], {day:'numeric',month:'short'})}</text><text x="${W-6}" y="${H-4}" text-anchor="end">Latest</text></g><path d="M${p.map((x, i) => X(i).toFixed(1) + ' ' + Y(x.s).toFixed(1)).join('L')}" stroke="var(--sea)" stroke-width="3"/>${p.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x.s)}" r="${i === p.length-1 ? 5 : 3}" fill="var(--${i === p.length-1 ? 'hot' : 'sea'})" stroke="none"/>`).join('')}</svg>`;
}
function draw() {
  $('v').innerHTML = V[view]();
  const cur = parent[view] || view; $('nav').innerHTML = TABS.map(([k, t, i]) => `<button data-a="tab" data-id="${k}" ${k === cur ? 'aria-current="page"' : ''}>${ic(i)}${t}</button>`).join('');
}
let tt; function toast(m, u) { undo = u || null; $('toast').innerHTML = `<span>${esc(m)}</span>${u ? '<button data-a="undo">Undo</button>' : ''}`; $('toast').className = 'on'; clearTimeout(tt); tt = setTimeout(() => $('toast').className = '', 5000); }
function removeWithUndo(key, id, msg) { const i = D[key].findIndex(x => String(x.t) === id); if (i < 0) return; const [o] = D[key].splice(i, 1); save(); draw(); toast(msg, () => { D[key].splice(i, 0, o); save(); draw(); }); }

// ---------- session ----------
let S = null;
function* script(p, len) {
  yield {k:'ready', s:3, label:'Get ready'};
  if (p.type === 'rounds') {
    const o = opts(p);
    for (let r = 1; r <= len; r++) {
      for (let b = 1; b <= o.n; b++) { const t = `Round ${r} of ${len}, breath ${b} of ${o.n}`; yield {k:'in', s:p.pace[0]*o.pace, text:t}; yield {k:'out', s:p.pace[1]*o.pace, text:t}; }
      yield {k:'rest', s:o.hold || Infinity, open:true, label:'Hold, lungs relaxed', text:o.hold ? `Up to ${mmss(o.hold)}. Tap to breathe sooner` : 'Tap when you want to breathe'};
      yield {k:'in', s:3, label:'Recovery breath in'}; yield {k:'hold', s:p.rec}; yield {k:'out', s:4, label:'Let it go'};
    }
    return;
  }
  const end = len * 60;
  while (S.el < end - .05) { // always finishes the breath it started
    const f = Math.min(1, S.el / (end * .8)); let st = p.steps;
    if (p.ramp) { const g = k => (p.steps.find(s => s[0] === k) || [k, 0])[1]; st = p.ramp.map(([k, to]) => [k, g(k) + (to - g(k)) * f]).filter(s => s[1] >= .5); }
    for (let i = 0; i < st.length; i++) { const [k, s, label, to] = st[i]; yield {k, s:+s, label, to}; }
  }
}
function start(p) {
  const len = +(D.mins[p.id] || (p.type === 'rounds' ? p.rounds : p.min) || 5);
  if (T) clearInterval(T.iv), T = null;
  S = {p, len, el:0, st:0, lvl:0, from:0, holds:[], paused:false, last:performance.now(), t0:Date.now(), prompt:-1, had:Snd.playing}; S.gen = script(p, len);
  document.activeElement?.blur(); $('toast').className = ''; $('left').textContent = mmss(p.type === 'rounds' ? 0 : len*60); $('ses').className = 'on'; $('pause').textContent = 'Pause'; $('say').textContent = '';
  Snd.unlock(); if (D.sesSound) Snd.play(D.mix, D.bi); else Snd.stop();
  N?.keepOn(true); if (!N) navigator.wakeLock?.request('screen').then(w => S ? S.wake = w : w.release()).catch(() => {});
  syncBg(); next(); S.iv = setInterval(tick, 50); requestAnimationFrame(paint);
}
function next() {
  S.from = S.lvl; const r = S.gen.next(); if (r.done) return finish(true);
  const c = S.cur = r.value; S.to = c.k === 'in' ? (c.to ?? 1) : c.k === 'out' ? 0 : c.k === 'hold' ? S.from || 1 : c.k === 'rest' ? 0 : S.from;
  const label = c.label || NAME[c.k]; $('lab').textContent = label; if (!S.p.prompts) $('say').textContent = c.text || '';
  if (c.k === 'ready') return;
  Snd.cue(c.k, D.cue, D.cueVol, c.open ? 2 : c.s);
  if (D.haptic) buzz({in:[0,70], hold:[0,25], out:[0,35,90,35], rest:[0,25]}[c.k]);
  if (D.voice && !S.p.prompts && (c.open || c.s >= 1.9)) speak(label);
}
const buzz = a => { if (N) N.vibrate(a.join(',')); else navigator.vibrate?.(a.slice(1)); };
const speak = t => { if (N) N.speak(t); else if (window.speechSynthesis) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = .9; speechSynthesis.speak(u); } };
const hush = () => { if (N) N.hush(); else window.speechSynthesis?.cancel(); };
function advance(dt) {
  let left = dt;
  while (S && left > 1e-9) {
    const c = S.cur, room = c.s - S.st, d = Math.min(room, left); S.st += d; if (c.k !== 'ready') S.el += d; left -= d;
    const f = c.open ? Math.min(1, S.st/2) : Math.min(1, S.st/c.s); S.lvl = S.from + (S.to - S.from) * (.5 - Math.cos(Math.PI * f)/2);
    if (S.st >= c.s - 1e-6) { if (c.open) keepHold(c.s); S.st = 0; S.lvl = S.to; next(); }
  }
}
function tick() {
  if (!S || S.paused) return; const t = performance.now(), dt = (t - S.last)/1000; S.last = t; advance(Math.min(dt, 2)); if (!S) return;
  const c = S.cur; $('num').textContent = c.open ? mmss(S.st) : c.s < 2 ? '' : Math.ceil(c.s - S.st - .02) || 1;
  $('left').textContent = S.p.type === 'rounds' ? mmss(S.el) : mmss(Math.max(0, S.len*60 - S.el));
  const P = S.p.prompts; if (P && c.k !== 'ready') { const i = Math.min(P.length - 1, Math.floor(S.el / (S.len*60) * P.length)); if (i !== S.prompt) { S.prompt = i; $('say').textContent = P[i]; if (D.voice) speak(P[i]); } }
}
// Playback with the screen off: the Android side keeps running for as long as this says something is active
const syncBg = () => N?.background(!!(S && !S.paused) || Snd.playing, S ? S.p.name : 'Sounds');
let offT = null;
function armOff() { clearTimeout(offT); if (D.off && Snd.playing) offT = setTimeout(() => { if (S) S.had = false; else { Snd.stop(); syncBg(); if (view === 'sounds') draw(); } }, D.off * 60000); }
window.stopAll = () => { held = null; pause(true); Snd.stop(); clearTimeout(offT); syncBg(); if (!S && view === 'sounds') draw(); };
let held = null; // what a phone call interrupted
window.interrupt = on => { if (on) { if (held) return; held = {ses:!!(S && !S.paused), snd:!S && Snd.playing}; if (held.ses) pause(true, true); else if (held.snd) Snd.stop(); } else if (held) { const h = held; held = null; if (h.ses) pause(false); else if (h.snd && !S) { Snd.play(D.mix, D.bi); syncBg(); } } };
function pause(on, keep) { if (!S || S.paused === on) return; S.paused = on; S.last = performance.now(); $('pause').textContent = on ? 'Resume' : 'Pause'; if (on) { Snd.quiet(); hush(); if (S.p.type === 'rounds' || D.sesSound) Snd.stop(); } else if (D.sesSound) Snd.play(D.mix, D.bi); if (!keep) syncBg(); }
function keepHold(s) { const h = {t:Date.now(), s:n1(s), k:'rounds'}; S.holds.push(h.s); D.holds.push(h); save(); }
function endOpen() { if (S?.cur?.open && !S.paused && S.st > .6) { keepHold(S.st); S.st = 0; S.lvl = 0; next(); } }
function finish(full) {
  const s = S; clearInterval(s.iv); S = null; s.wake?.release(); hush(); Snd.quiet(); if (!s.had) Snd.stop(); N?.keepOn(false); setTimeout(syncBg, 5000); /* let the closing chime ring out */ $('ses').className = '';
  if (s.el >= 20) { D.log.push({t:s.t0, id:s.p.id, n:s.p.name, s:Math.round(s.el)}); save(); }
  if (full) { Snd.cue('done', D.cue, D.cueVol, 3); if (D.haptic) buzz([0,60,120,60,120,120]); }
  go('prog'); toast(s.el < 20 ? 'Too short to save' : (full ? 'Well done. ' : 'Saved. ') + mmss(s.el) + ' of ' + s.p.name + (s.holds.length ? '. Holds: ' + s.holds.map(h => Math.round(h) + 's').join(', ') : ''));
}
// Scene: the tide rises as you breathe in and falls as you breathe out
const cv = $('cv'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)'), night = matchMedia('(prefers-color-scheme: dark)');
function paint(t) {
  if (!S) return; requestAnimationFrame(paint); if ($('ses').classList.contains('dark')) return;
  const r = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (cv.width !== (W*r|0) || cv.height !== (H*r|0)) cv.width = W*r, cv.height = H*r;
  const n = night.matches; g.setTransform(r,0,0,r,0,0); g.fillStyle = n ? '#1d2333' : '#f9d8c9'; g.fillRect(0,0,W,H);
  const y = H*.88 - S.lvl*H*.68, m = calm.matches ? 0 : 1, w = (x, a, l, v) => a*m*Math.sin(x/l + t/1000*v);
  g.fillStyle = n ? '#ff8466' : '#ff7a57'; g.beginPath(); g.arc(W*.72, H*.2, Math.min(W,H)*.15, 0, 7); g.fill();
  [[-16, n ? '#1f7089' : '#5fa3b3', 9, 60, .7],[0, n ? '#125a70' : '#0f6078', 7, 46, -.9],[H*.17, n ? '#0c4152' : '#0b4a5e', 10, 80, .5]].forEach(([o, c, a, l, v]) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, y + o + w(x, a, l, v)); g.lineTo(W + 8, H); g.fill(); });
  const bx = W*.2, by = y + w(bx, 7, 46, -.9); g.save(); g.translate(bx, by); g.rotate(m*Math.sin(t/900)*.12); g.fillStyle = '#fff'; g.fillRect(-2, -44, 4, 30); g.fillStyle = n ? '#ff8466' : '#c93c1f'; g.beginPath(); g.moveTo(2,-44); g.lineTo(20,-37); g.lineTo(2,-30); g.fill(); g.beginPath(); g.moveTo(-17,-14); g.lineTo(17,-14); g.lineTo(11,10); g.lineTo(-11,10); g.fill(); g.restore();
}

// ---------- actions ----------
const syncRem = () => { save(); N?.reminders(D.rem.join(',')); };
const editable = p => ({id:p.custom ? p.id : 'c' + Date.now(), isNew:!p.custom, custom:true, name:p.custom ? p.name : p.name + ' (mine)', goals:[...(p.goals||['calm'])], min:p.min || 5, about:p.custom ? p.about : '', warn:p.warn, steps:p.steps.map(s => [...s])});
const A = {
  tab:id => go(id), open:id => go('pattern', id), back:() => go(view === 'pattern' && A.from ? A.from : parent[view] || 'home'), settings:() => go('settings'), lesson:id => go('lesson', id),
  goal:id => { goal = id; const y = scrollY; draw(); scrollTo(0, y); }, fav:id => { const i = D.fav.indexOf(id); i < 0 ? D.fav.push(id) : D.fav.splice(i, 1); save(); const y = scrollY; draw(); scrollTo(0, y); },
  mins:id => { D.mins[arg] = +id; save(); const y = scrollY; const ok = $('okbox')?.checked; draw(); if (ok) $('okbox').checked = true; scrollTo(0, y); },
  opt:id => { const [k, v] = id.split(':'); D.opt[arg] = {...D.opt[arg], [k]:+v}; A.mins(D.mins[arg] || find(arg).rounds); },
  start:() => { const p = find(arg); if (p.warn && !D.ok[p.id]) { if (!$('okbox').checked) { $('okbox').focus(); $('okbox').closest('.warn').scrollIntoView({block:'center'}); return toast('Please read the note and tick the box first'); } D.ok[p.id] = 1; save(); } start(p); },
  new:() => { B = editable({name:'', steps:[['in',4],['hold',2],['out',6]]}); B.name = ''; go('build'); }, copy:id => { B = editable(find(id)); go('build'); }, edit:id => { B = editable(find(id)); go('build'); },
  badd:() => { B.steps.push([{in:'out',hold:'out',out:'in',rest:'in'}[B.steps.at(-1)?.[0]] || 'in', 4]); draw(); }, bdel:i => { if (B.steps.length < 2) return toast('Keep at least one step'); B.steps.splice(+i, 1); draw(); }, bup:i => { i = +i; [B.steps[i-1], B.steps[i]] = [B.steps[i], B.steps[i-1]]; draw(); }, bgoal:id => { B.goals = [id]; draw(); },
  bsave:() => { const p = clone(B); p.name = p.name.trim() || 'My pattern'; delete p.isNew; p.steps = p.steps.map(s => [s[0], Math.min(120, Math.max(.5, +s[1] || 4)), s[2] || undefined, s[3]]); const i = D.custom.findIndex(c => c.id === p.id); i < 0 ? D.custom.push(p) : D.custom[i] = p; save(); go('pattern', p.id); },
  bkill:() => { const i = D.custom.findIndex(c => c.id === B.id), [o] = D.custom.splice(i, 1); save(); go('home'); toast('Pattern deleted', () => { D.custom.splice(i, 0, o); save(); draw(); }); },
  hk:id => { if (T) clearInterval(T.iv), T = null; holdKind = id; draw(); },
  sw:() => { if (!T) { const t0 = performance.now(); T = {t0, iv:setInterval(() => { const s = (performance.now() - t0)/1000; $('sw').textContent = mmss(s) + '.' + Math.floor(s*10%10); }, 100)}; N?.keepOn(true); $('swb').textContent = 'Stop'; } else { const s = n1((performance.now() - T.t0)/1000); clearInterval(T.iv); T = null; N?.keepOn(false); if (s >= 1) { D.holds.push({t:Date.now(), s, k:holdKind}); save(); } draw(); if (s >= 1) toast('Saved: ' + s + ' seconds'); } },
  hdel:id => removeWithUndo('holds', id, 'Result deleted'), ldel:id => removeWithUndo('log', id, 'Session deleted'), undo:() => { const u = undo; $('toast').className = ''; u?.(); },
  play:() => { Snd.playing ? Snd.stop() : Snd.play(D.mix, D.bi); if (Snd.playing) N?.askNotify(); held = null; armOff(); syncBg(); draw(); }, mixset:i => { const [, m, b] = MIXES[i]; D.mix = {...m}; D.bi.beat = b; save(); if (!Snd.playing) N?.askNotify(); Snd.play(D.mix, D.bi); armOff(); syncBg(); draw(); }, off:id => { D.off = +id; save(); armOff(); const y = scrollY; draw(); scrollTo(0, y); }, beat:id => { D.bi.beat = +id; save(); Snd.apply(D.mix, D.bi); const y = scrollY; draw(); scrollTo(0, y); },
  ldone:() => { const i = D.done.indexOf(+arg); i < 0 ? D.done.push(+arg) : D.done.splice(i, 1); save(); go(i < 0 ? 'learn' : 'lesson', arg); },
  radd:() => { D.rem.push('09:00'); syncRem(); draw(); }, rdel:i => { D.rem.splice(+i, 1); syncRem(); draw(); },
  exp:() => { const j = JSON.stringify({app:'mybreath', v:1, data:D}); if (N) return N.exportBackup(j, 'my-breath-' + day() + '.json'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([j], {type:'application/json'})); a.download = 'my-breath-' + day() + '.json'; a.click(); }, imp:() => N ? N.importBackup() : $('file').click(),
  upchk:() => { toast('Checking...'); N.checkUpdate(true); }, upinst:() => N.installUpdate(),
  end:() => finish(false), pause:() => pause(!S.paused), dark:() => $('ses').classList.toggle('dark')
};
function restore(txt) { // checks shape before replacing anything
  try { const j = JSON.parse(txt), x = j.data; if (j.app !== 'mybreath' || !x) throw 0; const num = v => typeof v === 'number' && isFinite(v), str = v => typeof v === 'string';
    const c = clone(FRESH); ['fav','custom','log','holds','done','rem'].forEach(k => { if (!Array.isArray(x[k])) throw 0; });
    c.fav = x.fav.filter(str); c.done = x.done.filter(num); c.rem = x.rem.filter(r => /^\d\d:\d\d$/.test(r)).slice(0, 6);
    c.log = x.log.filter(l => num(l.t) && num(l.s) && str(l.n)).map(l => ({t:l.t, s:l.s, n:l.n, id:String(l.id)})); c.holds = x.holds.filter(h => num(h.t) && num(h.s)).map(h => ({t:h.t, s:h.s, k:String(h.k)}));
    c.custom = x.custom.filter(p => str(p.id) && str(p.name) && Array.isArray(p.steps) && p.steps.length && p.steps.every(s => NAME[s[0]] && +s[1] >= .5)).map(p => ({id:p.id, custom:true, name:p.name, about:String(p.about||''), warn:p.warn ? String(p.warn) : undefined, goals:(p.goals||[]).filter(g => GOALS[g]), min:+p.min || 5, steps:p.steps.map(s => [s[0], +s[1], s[2] ? String(s[2]) : undefined, num(s[3]) ? s[3] : undefined])}));
    ['sesSound','voice','haptic'].forEach(k => c[k] = !!x[k]); c.upd = x.upd !== false; if (['chime','swell','off'].includes(x.cue)) c.cue = x.cue; if (num(x.cueVol)) c.cueVol = x.cueVol;
    c.mix = {}; SOUNDS.forEach(([k]) => { if (num(x.mix?.[k])) c.mix[k] = x.mix[k]; }); ['beat','tone','vol'].forEach(k => { if (num(x.bi?.[k])) c.bi[k] = x.bi[k]; }); Object.entries(x.mins||{}).forEach(([k, v]) => { if (num(v) && v > 0) c.mins[k] = v; }); if (num(x.off) && x.off >= 0) c.off = x.off;
    PATTERNS.filter(p => p.ns).forEach(p => { const o = x.opt?.[p.id]; if (o) { const r = {}; if (p.ns.includes(o.n)) r.n = o.n; if ([1.3,1,.8].includes(o.pace)) r.pace = o.pace; if (num(o.hold) && o.hold >= 0 && o.hold <= 180) r.hold = o.hold; c.opt[p.id] = r; } });
    const old = D; D = c; syncRem(); draw(); toast('Backup restored', () => { D = old; syncRem(); draw(); });
  } catch (e) { toast('That file is not a My Breath backup'); } }
document.addEventListener('click', e => {
  if (S && !e.target.closest('[data-a]') && e.target.closest('#ses')) return endOpen();
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (b.dataset.a === 'open') A.from = view === 'learn' || view === 'lesson' ? 'learn' : null; A[b.dataset.a]?.(b.dataset.id);
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'q') { q = t.value; $('list').innerHTML = list(); } else if (t.id === 'bname') B.name = t.value; else if (t.id === 'babout') B.about = t.value;
  else if (d.mix) { D.mix[d.mix] = +t.value; save(); Snd.apply(D.mix, D.bi); } else if (d.bi) { D.bi[d.bi] = +t.value; save(); Snd.apply(D.mix, D.bi); const o = $('bi_' + d.bi); if (d.bi !== 'vol') o.textContent = t.value + ' Hz'; }
  else if (d.b) { const [i, k] = d.b.split(','); B.steps[i][k] = k === '1' ? +t.value : t.value; if (k === '0') B.steps[i].length = Math.min(B.steps[i].length, 3); $('btot').textContent = 'One cycle: ' + n1(B.steps.reduce((a, s) => a + +s[1], 0)) + ' seconds'; }
  else if (d.set) { D[d.set] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value; save(); }
});
document.addEventListener('change', e => { const t = e.target; if (t.dataset.rem && t.value) { D.rem[t.dataset.rem] = t.value; syncRem(); } if (t.id === 'file' && t.files[0]) t.files[0].text().then(restore); });
// In the Android app the page is never hidden while something plays. In a browser, or if the service could not start, pause instead
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); if (!S && Snd.playing) { Snd.stop(); syncBg(); if (view === 'sounds') draw(); } } });
document.addEventListener('keydown', e => { if (S && e.key === 'Escape') finish(false); });
window.updateReady = v => { if (upd === v) return; upd = v; if (!S && (view === 'settings' || (view === 'home' && document.activeElement?.id !== 'q'))) { const y = scrollY; draw(); scrollTo(0, y); } };
window.autoCheck = () => { if (N && D.upd) N.checkUpdate(false); };
window.appBack = () => { if (S) { finish(false); return true; } if (view === 'home') return false; if (parent[view]) A.back(); else go('home'); return true; };
window.setInsets = (t, b) => { document.documentElement.style.setProperty('--st', t + 'px'); document.documentElement.style.setProperty('--sb', b + 'px'); };
if (N) { const [t, b] = N.insets().split(','); setInsets(t, b); }
draw();
autoCheck();
