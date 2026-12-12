/* Social Story Builder – recordings (v1 · Dec 11 2026)
   Record your voice (or a student's) and attach it to a page or to anything on a book page.
   Recordings are stored inside the story as small audio files (up to 60 seconds each), so they
   travel with the story and sync like the rest of it.
   window.SSBRec = { box(el, get, set) → recorder controls in el, play(src), stop(), ok } */
(function () {
  'use strict';
  const MAX = 60, STORE_KEY = 'ssb.rec.store';
  /* where recordings are kept: 'sync' = with the story on every device (Google Sheet sync), 'local' = only on this device */
  const store = () => { try { return localStorage.getItem(STORE_KEY) === 'local' ? 'local' : 'sync'; } catch (e) { return 'sync'; } };
  const setStore = v => { try { localStorage.setItem(STORE_KEY, v === 'local' ? 'local' : 'sync'); } catch (e) {} document.querySelectorAll('.ssbStore').forEach(x => drawChooser(x)); };
  const STORE_OPTS = [['sync', 'Every device', 'Saved with the story and synced to your Google Sheet, so your phone and computer both have them.'],
    ['local', 'Only this device', 'Never sent anywhere. Other devices won’t have the recordings (good for students’ voices).']];
  function drawChooser(el) {
    const cur = store();
    el.innerHTML = `<div class="sopts">${STORE_OPTS.map(([v, l]) => `<button type="button" data-store="${v}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div><div class="shelp">${STORE_OPTS.find(o => o[0] === cur)[2]}</div>`;
  }
  /* "Keep recordings on: Every device | Only this device" (setting for this device) */
  function chooser(el) {
    el.classList.add('ssbStore'); drawChooser(el);
    el.addEventListener('click', e => { const b = e.target.closest('[data-store]'); if (!b) return; e.stopPropagation(); setStore(b.dataset.store);
      if (window.ssbSync && ssbSync.on && ssbSync.on()) ssbSync.changed(); });
  }
  const ok = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  const player = new Audio(); player.preload = 'auto';
  let playing = null;
  function play(src) {
    if (!src) return;
    if (playing === src && !player.paused) { player.pause(); player.currentTime = 0; playing = null; return; }   // tap again to stop
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    player.src = src; playing = src; player.currentTime = 0; player.play().catch(() => {});
  }
  function stop() { player.pause(); playing = null; }
  player.addEventListener('ended', () => { playing = null; });

  const css = `.ssbRec{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.ssbRec button{border:1px solid rgba(0,0,0,.18);background:#fff;color:#2a2233;border-radius:999px;padding:7px 13px;font:inherit;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.ssbRec button.rec{background:#b3263a;border-color:#b3263a;color:#fff}
.ssbRec button.rec .rdot,.ssbRec button.rec .rsq{background:#fff}
.ssbRec button.rec.on{animation:ssbPulse 1s infinite}
.ssbRec button.del{color:#b3263a}
.ssbRec .rdot{width:9px;height:9px;border-radius:50%;background:currentColor;display:inline-block}
.ssbRec .rsq{width:9px;height:9px;background:currentColor;display:inline-block}
.ssbRec .rtri{width:0;height:0;border-left:9px solid currentColor;border-top:5px solid transparent;border-bottom:5px solid transparent;display:inline-block}
.ssbRec .rtm{font-size:12px;opacity:.7;min-width:44px}
.ssbRec .rmsg{font-size:12px;opacity:.75;flex-basis:100%}
.ssbStore .sopts{display:inline-flex;border:1px solid rgba(0,0,0,.18);border-radius:999px;overflow:hidden;background:#fff}
.ssbStore .sopts button{border:0;background:transparent;color:#2a2233;padding:7px 13px;font:inherit;font-size:13px;cursor:pointer}
.ssbStore .sopts button.on{background:#2a2233;color:#fff}
.ssbStore .shelp{font-size:12px;opacity:.75;margin-top:6px;line-height:1.4}
@keyframes ssbPulse{50%{opacity:.6}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const pickType = () => ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  const toData = blob => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
  const secs = n => n >= 60 ? '1 min' : Math.floor(n) + ' sec';

  /* controls for one recording: get() → current data URL or '', set(dataUrl or null) */
  function box(el, get, set) {
    let rec = null, chunks = [], t0 = 0, tick = null, stream = null;
    el.classList.add('ssbRec');
    function draw(msg) {
      const has = !!get(), on = !!rec;
      el.innerHTML = !ok ? '<span class="rmsg">This browser can’t record. Try Safari on iPhone or Chrome on a computer.</span>'
        : on ? `<button type="button" class="rec on" data-r="stop"><span class="rsq"></span>Stop</button><span class="rtm">0 sec</span><span class="rmsg">Recording… (up to ${MAX} seconds)</span>`
        : `<button type="button" class="rec" data-r="rec"><span class="rdot"></span>${has ? 'Record again' : 'Record'}</button>${has ? '<button type="button" data-r="play"><span class="rtri"></span>Play</button><button type="button" class="del" data-r="del">Remove</button>' : ''}${msg ? `<span class="rmsg">${msg}</span>` : ''}`;
    }
    async function start() {
      stop();
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (e) { return draw('The microphone is blocked. Allow it for this site in your browser settings, then try again.'); }
      const type = pickType(); chunks = [];
      try { rec = new MediaRecorder(stream, Object.assign({ audioBitsPerSecond: 32000 }, type ? { mimeType: type } : {})); } catch (e) { rec = new MediaRecorder(stream); }
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = async () => {
        clearInterval(tick); stream.getTracks().forEach(t => t.stop()); const r = rec; rec = null;
        const blob = new Blob(chunks, { type: (r.mimeType || type || 'audio/webm').split(';')[0] });
        if (blob.size < 800) return draw('That was too short. Try again.');
        set(await toData(blob)); draw('Saved.');
      };
      rec.start(250); t0 = Date.now(); draw();
      tick = setInterval(() => { const s = (Date.now() - t0) / 1000, tm = el.querySelector('.rtm'); if (tm) tm.textContent = secs(s); if (s >= MAX && rec) rec.stop(); }, 250);
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-r]'); if (!b) return; e.stopPropagation();
      const k = b.dataset.r;
      if (k === 'rec') start();
      if (k === 'stop' && rec) rec.stop();
      if (k === 'play') play(get());
      if (k === 'del' && confirm('Remove this recording?')) { stop(); set(null); draw(); }
    });
    draw();
    return { stop: () => { if (rec) rec.stop(); } };
  }
  window.SSBRec = { box, play, stop, ok, store, setStore, chooser };
})();
