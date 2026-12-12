/* Social Story Builder – Google Sheet sync (v1 · Dec 10 2026)
   Keeps stories the same on every device through your own "Social Story Sync" Apps Script (sync/Code.gs + sync/SETUP.md).
   • Pushes a story a couple of seconds after it changes; pulls newer copies when the page opens or comes back into view.
   • Student photos (🔒 Drive photos and uploaded photos) are never sent – they stay on the device where you added them,
     and stay in the story there when a newer copy comes in from another device.
   • Drawings (and any other non-private picture stored inside the story) are sent once as a picture file in your Drive
     "Social Story Pictures" folder and swapped for that link, which also frees space on the device.
   Works with window.SSB_SYNC_HOST = { kind, live() → the page's story list, replace(list), save(), busy() } set by the page. */
(function () {
  'use strict';
  const CFG_KEY = 'ssb.sync.v1';
  const H = () => window.SSB_SYNC_HOST;
  const cfg = () => { try { return JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); } catch (e) { return {}; } };
  const setCfg = c => { try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch (e) {} };
  const on = () => { const c = cfg(); return !!(c.url && c.key); };
  const recLocal = () => !!(window.SSBRec && SSBRec.store() === 'local');
  const isPriv = im => im && (im.source === 'drive' || im.source === 'upload' || im.so === 'drive' || im.so === 'upload');
  let state = 'off', lastAt = 0, busyNow = false, again = false, timer = null;

  async function call(action, payload) {
    const c = cfg();
    const r = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, key: c.key, kind: H().kind }, payload || {})) });
    const j = await r.json(); if (!j.ok) throw new Error(j.error || 'Sync failed'); return j.data;
  }

  /* a copy that is safe to send: no student photos; pictures stored inside the story become Drive links */
  async function outgoing(s) {
    const c = JSON.parse(JSON.stringify(s));
    c.pages.forEach(p => {
      p.imgs = (p.imgs || []).filter(im => !isPriv(im));
      if (isPriv(p.bg)) p.bg = null;
      if (p.deco && p.deco.items) p.deco.items = p.deco.items.filter(it => !isPriv(it));
      if (recLocal()) { delete p.au; ((p.deco || {}).items || []).forEach(it => delete it.au); }   // recordings kept only on this device
    });
    const jobs = [];
    const fix = (obj, key) => { const v = obj && obj[key]; if (typeof v === 'string' && v.startsWith('data:')) jobs.push(upload(v).then(u => { obj[key] = u; swapLocal(v, u); })); };
    c.pages.forEach(p => { (p.imgs || []).forEach(im => fix(im, 'src')); if (p.bg) fix(p.bg, 'src'); ((p.deco || {}).items || []).forEach(it => { fix(it, 'v'); }); });
    if (c.cover) fix(c, 'cover');
    await Promise.all(jobs);
    return c;
  }
  const picCache = (() => { try { return JSON.parse(localStorage.getItem('ssb.sync.pics') || '{}'); } catch (e) { return {}; } })();
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i += Math.max(1, Math.floor(s.length / 4000))) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return s.length + ':' + h; };
  async function upload(dataUrl) {
    const k = hash(dataUrl); if (picCache[k]) return picCache[k];
    const r = await call('pic', { data: dataUrl, name: 'story picture' }); picCache[k] = r.url;
    try { localStorage.setItem('ssb.sync.pics', JSON.stringify(picCache)); } catch (e) {}
    return r.url;
  }
  /* swap the same picture in this device's copy too (frees space) – only when nothing else is busy with the stories */
  const swaps = [];
  function swapLocal(from, to) { swaps.push([from, to]); }
  function applySwaps() {
    if (!swaps.length || H().busy()) return; const list = H().live(); let n = 0;
    const walk = o => { if (!o || typeof o !== 'object') return; Object.keys(o).forEach(k => { const v = o[k]; if (typeof v === 'string' && v.startsWith('data:')) { const sw = swaps.find(x => x[0] === v); if (sw) { o[k] = sw[1]; n++; } } else if (typeof v === 'object') walk(v); }); };
    walk(list); swaps.length = 0; if (n) H().save();
  }

  /* bring a newer copy in, keeping this device's student photos on the pages they were on */
  function merge(remote, local) {
    if (!local) return remote;
    const byId = {}; local.pages.forEach(p => byId[p.id] = p);
    remote.pages.forEach(p => {
      const lp = byId[p.id]; if (!lp) return;
      const mine = (lp.imgs || []).filter(isPriv); if (mine.length) p.imgs = (p.imgs || []).concat(mine);
      if (!p.bg && isPriv(lp.bg)) p.bg = lp.bg;
      if (recLocal()) {   // keep this device's own recordings on the same page / same thing
        if (lp.au && !p.au) p.au = lp.au;
        const li = ((lp.deco || {}).items || []).filter(it => !isPriv(it)), ri = (p.deco || {}).items || [];
        ri.forEach((it, k) => { const m = li[k]; if (m && m.au && !it.au && m.t === it.t) it.au = m.au; });
      }
      const md = ((lp.deco || {}).items || []).filter(isPriv); if (md.length) { p.deco = p.deco || { items: [], look: {} }; p.deco.items = (p.deco.items || []).concat(md); }
    });
    return remote;
  }

  async function syncNow(why) {
    if (!on() || !H()) return status('off');
    if (H().busy()) { clearTimeout(timer); timer = setTimeout(() => syncNow('retry'), 4000); return; }
    if (busyNow) { again = true; return; }
    busyNow = true; status('busy');
    try {
      const c = cfg(); c.sent = c.sent || {};
      const remote = await call('list'), rmap = {}; remote.forEach(r => rmap[r.id] = r);
      let local = JSON.parse(JSON.stringify(H().live())), changed = false;
      /* 1. newer on the sheet → bring in; deleted on another device → remove here */
      /* a story this device already had but no longer has was deleted here – unless someone changed it elsewhere since */
      const goneHere = r => !local.find(x => x.id === r.id) && c.sent[r.id] != null && (+r.updated || 0) <= c.sent[r.id];
      const want = remote.filter(r => { const l = local.find(x => x.id === r.id); return !r.deleted && !goneHere(r) && (!l || (+r.updated || 0) > (+l.updated || 0)); }).map(r => r.id);
      if (want.length) {
        const got = await call('get', { ids: want });
        got.forEach(js => { let s; try { s = JSON.parse(js); } catch (e) { return; } const i = local.findIndex(x => x.id === s.id); const m = merge(s, local[i]); if (i > -1) local[i] = m; else local.push(m); c.sent[s.id] = +s.updated || 0; changed = true; });
      }
      remote.filter(r => r.deleted).forEach(r => { const i = local.findIndex(x => x.id === r.id); if (i > -1 && (+local[i].updated || 0) <= (+r.updated || 0)) { local.splice(i, 1); changed = true; } delete c.sent[r.id]; });
      if (changed) { if (H().busy()) { again = true; throw new Error('busy'); } local.sort((a, b) => (+b.updated || 0) - (+a.updated || 0)); H().replace(local); local = JSON.parse(JSON.stringify(H().live())); }
      /* 2. newer here → send */
      for (const s of local) {
        const r = rmap[s.id];
        if (r && !r.deleted && (+r.updated || 0) >= (+s.updated || 0)) { c.sent[s.id] = +s.updated || 0; continue; }
        if (r && r.deleted && (+r.updated || 0) >= (+s.updated || 0)) continue;
        await call('put', { story: JSON.stringify(await outgoing(s)) }); c.sent[s.id] = +s.updated || 0;
      }
      /* 3. deleted here (sent before, gone now) → mark deleted on the sheet */
      for (const id of Object.keys(c.sent)) if (!local.find(x => x.id === id)) { await call('del', { id, updated: Date.now() }); delete c.sent[id]; }
      setCfg(Object.assign(cfg(), { sent: c.sent }));
      applySwaps();
      lastAt = Date.now(); status('ok');
    } catch (e) { if (e.message === 'busy') status('ok'); else status('err', e.message); }
    finally { busyNow = false; if (again) { again = false; clearTimeout(timer); timer = setTimeout(() => syncNow('again'), 1500); } }
  }
  function changed() { if (!on()) return; clearTimeout(timer); timer = setTimeout(() => syncNow('change'), 2500); }

  /* ---- the ☁ button + settings box ---- */
  function status(s, err) {
    state = s; const b = document.getElementById('btnSync'); if (!b) return;
    const t = new Date(lastAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    b.textContent = s === 'off' ? '☁ Sync' : s === 'busy' ? '☁ Syncing…' : s === 'ok' ? '☁ Synced ' + t : '☁ Sync problem';
    b.title = s === 'err' ? 'Last try: ' + (err || '') : s === 'ok' ? 'Stories match your Google Sheet (last checked ' + t + ')' : 'Keep stories the same on every device';
    b.classList.toggle('danger', s === 'err');
  }
  function openSettings() {
    const c = cfg(), bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal" role="dialog" aria-label="Sync" style="max-width:560px">
      <div class="m-head"><h3>☁ Keep stories the same on every device</h3><button class="btn ghost small" id="syClose">✕ Close</button></div>
      <div class="m-body" style="padding-top:14px">
        <p class="help" style="margin-top:0">Stories save to a Google Sheet in your own Drive through a small Apps Script you set up once (see <a href="https://github.com/cap136/SocialStoryBuilder/blob/main/sync/SETUP.md" target="_blank" rel="noopener">sync/SETUP.md</a>). Use the same link and sync word on your phone and computer.</p>
        <label class="f">Keep recordings on</label><div id="syRec"></div>
        <p class="help"><b>Student photos are never sent</b> (🔒 Drive photos and photos you upload). They stay only on the device where you added them.</p>
        <label class="f">Web app link (ends in /exec)</label><input class="t" id="syUrl" placeholder="https://script.google.com/macros/s/…/exec" value="${(c.url || '').replace(/"/g, '&quot;')}">
        <label class="f" style="margin-top:10px">Sync word</label><input class="t" id="syKey" type="password" placeholder="from the Execution log after running setup" value="${c.key ? '••••••••' : ''}">
        <div class="row" style="margin-top:14px;gap:8px;display:flex;flex-wrap:wrap"><button class="btn primary" id="sySave">Save and sync now</button>${on() ? '<button class="btn" id="syNow">Sync now</button><button class="btn danger" id="syOff">Turn sync off on this device</button>' : ''}</div>
        <p class="help" id="syMsg">${state === 'ok' ? 'Last synced ' + new Date(lastAt).toLocaleString() : state === 'err' ? 'Last try had a problem. Check the link and sync word.' : ''}</p>
      </div></div>`;
    document.body.appendChild(bg);
    if (window.SSBRec) SSBRec.chooser(bg.querySelector('#syRec'));
    const close = () => bg.remove(); bg.onclick = e => { if (e.target === bg) close(); }; bg.querySelector('#syClose').onclick = close;
    bg.querySelector('#sySave').onclick = async () => {
      const url = bg.querySelector('#syUrl').value.trim(), kv = bg.querySelector('#syKey').value.trim(), msg = bg.querySelector('#syMsg');
      if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { msg.textContent = 'Paste the Web app link from Deploy (it starts with https://script.google.com/).'; return; }
      const key = kv && !kv.startsWith('•') ? kv : c.key; if (!key) { msg.textContent = 'Paste your sync word.'; return; }
      setCfg(Object.assign(cfg(), { url, key })); msg.textContent = 'Checking…';
      try { await call('ping'); msg.textContent = 'Connected. Syncing…'; await syncNow('setup'); msg.textContent = state === 'ok' ? 'All set – your stories are in your Google Sheet.' : 'Connected, but syncing had a problem: try Sync now.'; }
      catch (e) { msg.textContent = 'That didn’t work: ' + e.message + '. Check the link (Deploy → Web app, Who has access: Anyone) and the sync word.'; }
    };
    const n = bg.querySelector('#syNow'); if (n) n.onclick = async () => { bg.querySelector('#syMsg').textContent = 'Syncing…'; await syncNow('button'); bg.querySelector('#syMsg').textContent = state === 'ok' ? 'Synced ✓' : 'Problem – try again in a minute.'; };
    const o = bg.querySelector('#syOff'); if (o) o.onclick = () => { if (!confirm('Stop syncing on this device? Stories stay here and in your Google Sheet.')) return; setCfg({}); status('off'); close(); };
  }
  function boot() {
    const b = document.getElementById('btnSync'); if (b) b.onclick = openSettings;
    status(on() ? 'ok' : 'off'); if (on()) { lastAt = Date.now(); syncNow('open'); }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && on() && Date.now() - lastAt > 20000) syncNow('back'); });
  }
  window.ssbSync = { changed, syncNow, openSettings, boot, on };
})();
