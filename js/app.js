import { STYLES, CATEGORIES, buildPrompt } from './styles.js';
import { drawFrame, NARRATION, DURATION } from './renderer.js';

const $ = (s, el = document) => el.querySelector(s);
const catName = Object.fromEntries(CATEGORIES);
const slug = s => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
STYLES.forEach((s, i) => { s.i = i; s.num = '#' + String(i + 1).padStart(2, '0'); s.catName = catName[s.cat]; s.slug = slug(s.name); });
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = matchMedia('(hover: hover)').matches;
const THUMB_T = 14.1;

let voPref = true;
try { const v = localStorage.getItem('pyvault-vo'); if (v !== null) voPref = v === '1'; } catch (e) { }

// ---------- fonts (canvas needs them loaded explicitly) ----------
const FONT_LOADS = ['700 40px Caveat', '40px "Permanent Marker"', '700 40px "Playfair Display"', 'italic 400 40px "Playfair Display"', '700 40px "Space Grotesk"', '700 40px "Space Mono"', '40px "Press Start 2P"', '40px "Bebas Neue"', '40px "Archivo Black"', '40px UnifrakturMaguntia', '40px "Special Elite"', '40px Righteous', '40px Shrikhand', '40px Bangers', '900 40px Nunito', '700 40px Cinzel', '40px VT323'];
const fontsReady = Promise.race([Promise.all(FONT_LOADS.map(f => document.fonts.load(f).catch(() => { }))), new Promise(r => setTimeout(r, 3500))]);

// ---------- toast & clipboard ----------
const toastEl = $('#toast'); let toastT;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 1800); }
async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); }
  catch (e) { const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  toast('Prompt copied ✓');
}

// ---------- canvas helpers ----------
function staticFrame(cv, s) { drawFrame(cv, cv.getContext('2d'), THUMB_T, s); }
const queue = []; let queueRunning = false;
function enqueue(cv, s) { queue.push([cv, s]); if (!queueRunning) { queueRunning = true; requestAnimationFrame(pump); } }
function pump() { const start = performance.now(); while (queue.length && performance.now() - start < 12) { const [cv, s] = queue.shift(); staticFrame(cv, s); cv.dataset.ready = '1'; } if (queue.length) requestAnimationFrame(pump); else queueRunning = false; }

// ---------- filters ----------
const filtersEl = $('#filters'); let activeCat = 'all', query = '';
const counts = STYLES.reduce((m, s) => (m[s.cat] = (m[s.cat] || 0) + 1, m), {});
filtersEl.innerHTML = [`<button class="chip active" data-cat="all">All <b>${STYLES.length}</b></button>`, ...CATEGORIES.map(([k, n]) => `<button class="chip" data-cat="${k}">${n} <b>${counts[k]}</b></button>`)].join('');
filtersEl.addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; activeCat = b.dataset.cat; filtersEl.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === b)); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); applyFilter(); });
$('#q').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); applyFilter(); });

// ---------- grid ----------
const grid = $('#grid');
grid.innerHTML = STYLES.map(s => `
  <article class="card" data-i="${s.i}">
    <div class="card-media" tabindex="0" role="button" aria-label="Preview ${s.name}">
      <canvas width="480" height="270"></canvas>
      <span class="play">▶ Preview</span>
    </div>
    <div class="card-body">
      <div class="card-meta"><span class="num">${s.num}</span><span class="cat">${s.catName}</span></div>
      <h3>${s.name}</h3>
      <p>${s.desc}</p>
      <div class="card-actions">
        <button class="btn ghost small" data-act="copy" type="button">Copy prompt</button>
        <button class="btn primary small" data-act="open" type="button">Preview</button>
      </div>
    </div>
  </article>`).join('');
const cards = [...grid.children];

function applyFilter() {
  let n = 0;
  cards.forEach(c => { const s = STYLES[+c.dataset.i]; const ok = (activeCat === 'all' || s.cat === activeCat) && (!query || (s.name + ' ' + s.desc + ' ' + s.catName).toLowerCase().includes(query)); c.classList.toggle('hidden', !ok); if (ok) n++; });
  $('#count').textContent = `Showing ${n} of ${STYLES.length} styles`;
  $('#empty').hidden = n > 0;
}
applyFilter();

// reveal + lazy thumbnails
const io = new IntersectionObserver(entries => entries.forEach(en => {
  if (!en.isIntersecting) return; const c = en.target; io.unobserve(c);
  const idx = [...grid.querySelectorAll('.card:not(.hidden)')].indexOf(c);
  setTimeout(() => c.classList.add('in'), reduced ? 0 : (idx % 4) * 70);
  fontsReady.then(() => enqueue(c.querySelector('canvas'), STYLES[+c.dataset.i]));
}), { rootMargin: '200px 0px' });
cards.forEach(c => io.observe(c));

grid.addEventListener('click', e => {
  const card = e.target.closest('.card'); if (!card) return; const s = STYLES[+card.dataset.i];
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'copy') return copyText(buildPrompt(s, voPref));
  if (act === 'open' || e.target.closest('.card-media')) openModal(s.i, card);
});
grid.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card-media')) { e.preventDefault(); openModal(+e.target.closest('.card').dataset.i, e.target.closest('.card')); } });

// 3D tilt + glare + hover-play
let hoverAnim = null;
if (canHover && !reduced) {
  grid.addEventListener('pointermove', e => {
    const c = e.target.closest('.card.in'); if (!c) return; const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.transform = `perspective(1000px) rotateX(${(.5 - y) * 10}deg) rotateY(${(x - .5) * 12}deg) translateZ(10px)`;
    c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
  });
  grid.addEventListener('pointerout', e => { const c = e.target.closest('.card'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; });
  grid.addEventListener('pointerover', e => {
    const m = e.target.closest('.card-media'); if (!m || (hoverAnim && hoverAnim.el === m)) return;
    stopHover(); const s = STYLES[+m.closest('.card').dataset.i]; const cv = m.querySelector('canvas'); const t0 = performance.now();
    hoverAnim = { el: m, cv, s, raf: 0 };
    const loop = now => { if (!hoverAnim || hoverAnim.el !== m) return; drawFrame(cv, cv.getContext('2d'), (now - t0) / 1000, s); hoverAnim.raf = requestAnimationFrame(loop); };
    hoverAnim.raf = requestAnimationFrame(loop);
  });
  grid.addEventListener('pointerleave', stopHover);
  grid.addEventListener('pointerout', e => { if (hoverAnim && !hoverAnim.el.contains(e.relatedTarget) && e.target.closest('.card-media') === hoverAnim.el) stopHover(); });
}
function stopHover() { if (!hoverAnim) return; cancelAnimationFrame(hoverAnim.raf); staticFrame(hoverAnim.cv, hoverAnim.s); hoverAnim = null; }

// ---------- 3D orbit carousel ----------
const FEATURED = ['Whiteboard Marker', 'Watercolor Bloom', 'Synthwave Sunset', 'Isometric Pastel', 'Film Noir', 'Comic Panel', 'Risograph Duotone', '8-Bit Arcade', 'Bioluminescent Deep Sea', 'Paper Cutout Layers', 'Math Animation', 'Art Deco Gold'].map(n => STYLES.find(s => s.name === n));
const orbit = $('#orbit'), stage = $('#orbitStage');
const R3 = () => innerWidth < 640 ? 360 : 700;
orbit.innerHTML = FEATURED.map(s => `<div class="orbit-panel" data-i="${s.i}"><canvas width="480" height="270"></canvas><div class="op-label">${s.name}<small>${s.num}</small></div></div>`).join('');
const panels = [...orbit.children];
function layoutOrbit() { const r = R3(); panels.forEach((p, i) => { p.style.transform = `rotateY(${i * 360 / panels.length}deg) translateZ(${r}px)`; }); }
layoutOrbit(); addEventListener('resize', layoutOrbit);
fontsReady.then(() => panels.forEach(p => enqueue(p.querySelector('canvas'), STYLES[+p.dataset.i])));
let ang = 0, vel = reduced ? 0 : .12, dragging = false, lastX = 0, moved = 0, orbitVisible = false, panelAnim = 0;
new IntersectionObserver(([e]) => { orbitVisible = e.isIntersecting; }).observe(stage);
stage.addEventListener('pointerdown', e => { dragging = true; moved = 0; lastX = e.clientX; stage.classList.add('dragging'); stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointermove', e => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx); ang += dx * .25; vel = dx * .25; });
stage.addEventListener('pointerup', e => {
  dragging = false; stage.classList.remove('dragging');
  if (moved < 6) { const el = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.classList && x.classList.contains('orbit-panel')); if (el) openModal(+el.dataset.i, el); }
});
stage.addEventListener('pointercancel', () => { dragging = false; stage.classList.remove('dragging'); });
function orbitLoop(now) {
  if (orbitVisible && !document.body.classList.contains('lock')) {
    if (!dragging) { vel += ((reduced ? 0 : .12) - vel) * .03; ang += vel; }
    orbit.style.transform = `translateZ(-${R3() * .55}px) rotateX(-7deg) rotateY(${ang}deg)`;
    // animate the panel currently facing the viewer
    const front = ((Math.round(-ang / (360 / panels.length)) % panels.length) + panels.length) % panels.length;
    if (!reduced && fontsReady.done) { const p = panels[front]; drawFrame(p.querySelector('canvas'), p.querySelector('canvas').getContext('2d'), now / 1000, STYLES[+p.dataset.i]); if (panelAnim !== front) { const old = panels[panelAnim]; if (old) staticFrame(old.querySelector('canvas'), STYLES[+old.dataset.i]); panelAnim = front; } }
  }
  requestAnimationFrame(orbitLoop);
}
fontsReady.then(() => { fontsReady.done = true; });
requestAnimationFrame(orbitLoop);

// ---------- hero: mouse-reactive 3D heading & cursor glow ----------
const h3d = $('#h3d'), glow = $('.glow-cursor');
if (canHover && !reduced) addEventListener('pointermove', e => {
  const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
  h3d.children[0].style.transform = `rotateX(${-y * 10}deg) rotateY(${x * 14}deg) translateZ(20px)`;
  h3d.children[1].style.transform = `rotateX(${-y * 12}deg) rotateY(${x * 18}deg) translateZ(40px)`;
  glow.style.left = e.clientX + 'px'; glow.style.top = e.clientY + 'px';
}, { passive: true });
$('#surprise').addEventListener('click', e => openModal(Math.floor(Math.random() * STYLES.length), e.currentTarget));
$('#yr').textContent = new Date().getFullYear();

// ---------- modal player ----------
const modal = $('#modal'), mCanvas = $('#m-canvas'), mCtx = mCanvas.getContext('2d'), mTabs = $('.m-tabs');
const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
let player = { i: 0, t: 0, playing: false, last: 0, raf: 0, spoken: -1, opener: null };
let voice = null;
function pickVoice() { if (!synth) return; const vs = synth.getVoices(); voice = vs.find(v => /en[-_](IN|GB|US)/i.test(v.lang) && /natural|google|samantha|daniel|aria|jenny|guy/i.test(v.name)) || vs.find(v => /^en/i.test(v.lang)) || null; }
if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }

function sizeCanvas() { const r = mCanvas.getBoundingClientRect(); const dpr = Math.min(devicePixelRatio || 1, 2); const w = Math.min(1600, Math.round(r.width * dpr)) || 1280; mCanvas.width = w; mCanvas.height = Math.round(w * 9 / 16); }
function setVO(on, restart = true) {
  voPref = on; try { localStorage.setItem('pyvault-vo', on ? '1' : '0'); } catch (e) { }
  mTabs.classList.toggle('novo', !on); mTabs.querySelectorAll('.m-tab').forEach(b => b.setAttribute('aria-selected', String((b.dataset.vo === '1') === on)));
  $('#m-prompt').textContent = buildPrompt(STYLES[player.i], on); $('#m-prompt-mode').textContent = on ? '· with voiceover' : '· no voiceover';
  $('#m-note').hidden = !(on && !synth);
  if (synth) synth.cancel();
  if (restart) { player.t = 0; player.spoken = -1; play(); }
  caption();
}
mTabs.addEventListener('click', e => { const b = e.target.closest('.m-tab'); if (b) setVO(b.dataset.vo === '1'); });

function caption() {
  const el = $('#m-caption'); if (!voPref) { el.classList.remove('show'); return; }
  let line = null; NARRATION.forEach(([s, txt]) => { if (player.t >= s) line = txt; });
  if (line && player.t < DURATION - .25) { if (el.textContent !== line) el.textContent = line; el.classList.add('show'); } else el.classList.remove('show');
}
function speakCheck() {
  if (!voPref || !synth || !player.playing) return;
  NARRATION.forEach(([s, txt], idx) => {
    if (player.t >= s && idx > player.spoken) {
      player.spoken = idx; if (player.t - s > .6) return; // don't start a line late after a seek
      synth.cancel(); const u = new SpeechSynthesisUtterance(txt.replace('A.I.', 'A I')); if (voice) u.voice = voice; u.rate = 1.04; u.pitch = 1; synth.speak(u);
    }
  });
}
function fmt(t) { return `0:${String(Math.floor(t)).padStart(2, '0')}`; }
function render() {
  drawFrame(mCanvas, mCtx, player.t, STYLES[player.i]);
  $('#m-fill').style.width = (player.t / DURATION * 100) + '%'; $('#m-time').textContent = `${fmt(player.t)} / ${fmt(DURATION)}`; caption();
}
function tick(now) {
  if (!player.playing) return;
  const dt = Math.min(.1, (now - player.last) / 1000); player.last = now; player.t += dt;
  if (player.t >= DURATION) { player.t = 0; player.spoken = -1; }
  speakCheck(); render(); player.raf = requestAnimationFrame(tick);
}
function play() { if (player.playing) return; player.playing = true; player.last = performance.now(); $('#m-play').textContent = '❚❚'; $('#m-play').setAttribute('aria-label', 'Pause'); player.raf = requestAnimationFrame(tick); }
function pause() { player.playing = false; cancelAnimationFrame(player.raf); if (synth) synth.cancel(); $('#m-play').textContent = '▶'; $('#m-play').setAttribute('aria-label', 'Play'); render(); }
function seek(t) { player.t = Math.max(0, Math.min(DURATION - .01, t)); player.spoken = -1; NARRATION.forEach(([s], i) => { if (player.t >= s + .6) player.spoken = i; }); if (synth) synth.cancel(); render(); }

function fill(i) {
  const s = STYLES[i]; player.i = i;
  $('#m-num').textContent = s.num; $('#m-cat').textContent = s.catName; $('#m-title').textContent = s.name; $('#m-desc').textContent = s.desc;
  $('#m-prompt').textContent = buildPrompt(s, voPref);
  try { history.replaceState(null, '', '#style/' + s.slug); } catch (e) { }
}
function openModal(i, opener) {
  stopHover(); player.opener = opener || document.activeElement;
  fill(i); modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); document.body.classList.add('lock');
  window.dispatchEvent(new CustomEvent('vault:modal', { detail: true }));
  requestAnimationFrame(() => { sizeCanvas(); setVO(voPref, true); });
  setTimeout(() => $('.m-close').focus({ preventScroll: true }), 50);
}
function closeModal() {
  pause(); modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); document.body.classList.remove('lock');
  window.dispatchEvent(new CustomEvent('vault:modal', { detail: false }));
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
  if (player.opener && player.opener.focus) player.opener.focus({ preventScroll: true });
}
function step(d) { const vis = cards.filter(c => !c.classList.contains('hidden')).map(c => +c.dataset.i); const list = vis.length ? vis : STYLES.map(s => s.i); let k = list.indexOf(player.i); k = (k + d + list.length) % list.length; if (k < 0) k = 0; fill(list[k]); if (synth) synth.cancel(); player.t = 0; player.spoken = -1; play(); }

modal.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
$('#m-play').addEventListener('click', () => player.playing ? pause() : play());
mCanvas.addEventListener('click', () => player.playing ? pause() : play());
$('#m-restart').addEventListener('click', () => { seek(0); play(); });
$('#m-copy').addEventListener('click', () => copyText(buildPrompt(STYLES[player.i], voPref)));
$('#m-prev').addEventListener('click', () => step(-1));
$('#m-next').addEventListener('click', () => step(1));
const bar = $('#m-bar');
const barSeek = e => { const r = bar.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * DURATION); };
bar.addEventListener('pointerdown', e => { bar.setPointerCapture(e.pointerId); barSeek(e); bar.onpointermove = barSeek; });
bar.addEventListener('pointerup', () => { bar.onpointermove = null; });
bar.addEventListener('keydown', e => { if (e.key === 'ArrowRight') seek(player.t + 1); if (e.key === 'ArrowLeft') seek(player.t - 1); });
addEventListener('keydown', e => {
  if (!modal.classList.contains('open')) return;
  if (e.key === 'Escape') closeModal();
  else if (e.key === ' ' && !['BUTTON', 'INPUT'].includes(e.target.tagName)) { e.preventDefault(); player.playing ? pause() : play(); }
  else if (e.key === 'ArrowRight' && e.target !== bar) step(1);
  else if (e.key === 'ArrowLeft' && e.target !== bar) step(-1);
  else if (e.key === 'Tab') { const f = [...modal.querySelectorAll('button, [tabindex="0"]')].filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
});
addEventListener('resize', () => { if (modal.classList.contains('open')) { sizeCanvas(); render(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && player.playing) pause(); });

// deep link: #style/<slug>
const m = location.hash.match(/^#style\/(.+)$/);
if (m) { const s = STYLES.find(x => x.slug === m[1]); if (s) fontsReady.then(() => openModal(s.i)); }
