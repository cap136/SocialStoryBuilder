/**
 * Social Story Sync  (v1 · Dec 10 2026)
 * ---------------------------------------------------------------
 * Keeps your Social Story Builder stories (and Social Story Books) the same on
 * every device: stories are saved in a Google Sheet in your Drive, and drawings
 * become small picture files in a Drive folder.
 *
 * What is NOT sent here: student photos (🔒 Drive photos and photos you upload
 * from a phone or computer). Those stay only on the device where you added them.
 *
 * SETUP – see sync/SETUP.md in the GitHub repo (about 5 minutes):
 *   1. Paste this file into a new Apps Script project (script.new) and Save.
 *   2. Run  setup  once (▶ Run). Allow access. Open "Execution log" and copy your sync word.
 *   3. Deploy → New deployment → Web app → Execute as: Me · Who has access: Anyone → Deploy.
 *   4. In the builder press ☁ Sync, paste the Web app link and the sync word, Save.
 */

const SHEETS = { stories: 'Stories', books: 'Books' };   // one tab per site
const CHUNK = 45000;                                      // characters per cell (Sheets max is 50,000)

function props_() { return PropertiesService.getScriptProperties(); }

/** Run once from the editor. Makes the sheet, the picture folder and your sync word. */
function setup() {
  const p = props_();
  let ss;
  if (p.getProperty('SHEET_ID')) ss = SpreadsheetApp.openById(p.getProperty('SHEET_ID'));
  else { ss = SpreadsheetApp.create('Social Story Sync'); p.setProperty('SHEET_ID', ss.getId()); }
  Object.keys(SHEETS).forEach(k => {
    let sh = ss.getSheetByName(SHEETS[k]);
    if (!sh) sh = ss.insertSheet(SHEETS[k]);
    if (sh.getLastRow() === 0) { sh.appendRow(['id', 'title', 'updated', 'deleted', 'parts', 'story…']); sh.setFrozenRows(1); }
  });
  const first = ss.getSheetByName('Sheet1'); if (first && ss.getSheets().length > 1) ss.deleteSheet(first);
  if (!p.getProperty('FOLDER_ID')) {
    const f = DriveApp.createFolder('Social Story Pictures');
    f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    p.setProperty('FOLDER_ID', f.getId());
  }
  if (!p.getProperty('KEY')) p.setProperty('KEY', Utilities.getUuid().replace(/-/g, '').slice(0, 20));
  Logger.log('Sheet: ' + ss.getUrl());
  Logger.log('Your sync word (paste it into the builder): ' + p.getProperty('KEY'));
}

/** Shows the sync word again if you lose it. */
function showSyncWord() { Logger.log('Your sync word: ' + props_().getProperty('KEY')); }

function doGet() { return out_({ ok: true, app: 'Social Story Sync', v: 1 }); }

function doPost(e) {
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!b.key || b.key !== props_().getProperty('KEY')) throw new Error('Wrong sync word');
    const sh = sheet_(b.kind);
    if (b.action === 'list') return out_({ ok: true, data: list_(sh) });
    if (b.action === 'get') return out_({ ok: true, data: get_(sh, b.ids || []) });
    if (b.action === 'put') return out_({ ok: true, data: put_(sh, b.story) });
    if (b.action === 'del') return out_({ ok: true, data: del_(sh, b.id, b.updated) });
    if (b.action === 'pic') return out_({ ok: true, data: pic_(b.data, b.name) });
    if (b.action === 'ping') return out_({ ok: true, data: { sheet: SpreadsheetApp.openById(props_().getProperty('SHEET_ID')).getUrl() } });
    throw new Error('Unknown action');
  } catch (err) { return out_({ ok: false, error: String(err && err.message || err) }); }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sheet_(kind) {
  const ss = SpreadsheetApp.openById(props_().getProperty('SHEET_ID'));
  const name = SHEETS[kind] || SHEETS.stories;
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(['id', 'title', 'updated', 'deleted', 'parts', 'story…']); sh.setFrozenRows(1); }
  return sh;
}
function rows_(sh) { const n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues(); }
function rowOf_(sh, id) { const ids = sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues(); for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2; return 0; }

function list_(sh) { return rows_(sh).filter(r => r[0]).map(r => ({ id: String(r[0]), title: String(r[1]), updated: +r[2] || 0, deleted: !!r[3] })); }
function get_(sh, ids) {
  const want = {}; ids.forEach(i => want[i] = 1);
  return rows_(sh).filter(r => want[String(r[0])] && !r[3]).map(r => { const n = +r[4] || 1; return r.slice(5, 5 + n).join(''); });
}
function put_(sh, json) {
  const s = JSON.parse(json), parts = [];
  for (let i = 0; i < json.length; i += CHUNK) parts.push(json.slice(i, i + CHUNK));
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    let row = rowOf_(sh, s.id); if (!row) row = sh.getLastRow() + 1;
    const cur = row <= sh.getLastRow() ? +sh.getRange(row, 3).getValue() || 0 : 0;
    if (cur > (+s.updated || 0)) return { skipped: true, updated: cur };          // the sheet already has a newer copy
    const width = Math.max(sh.getLastColumn(), 5 + parts.length);
    const vals = [s.id, s.title || '', +s.updated || Date.now(), '', parts.length].concat(parts);
    while (vals.length < width) vals.push('');
    sh.getRange(row, 1, 1, width).setNumberFormat('@').setValues([vals.map(String)]);
    return { saved: true };
  } finally { lock.releaseLock(); }
}
function del_(sh, id, updated) {
  const row = rowOf_(sh, id); if (!row) return { gone: true };
  const width = sh.getLastColumn();
  const vals = [id, sh.getRange(row, 2).getValue(), String(+updated || Date.now()), 'deleted', '0']; while (vals.length < width) vals.push('');
  sh.getRange(row, 1, 1, width).setValues([vals]);
  return { deleted: true };
}
/** A drawing (data: URL) → a picture file anyone with the link can view (never used for student photos). */
function pic_(dataUrl, name) {
  const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/); if (!m) throw new Error('Not a picture');
  const folder = DriveApp.getFolderById(props_().getProperty('FOLDER_ID'));
  const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], (name || 'drawing') + '.' + (m[1].split('/')[1] || 'png')));
  return { id: f.getId(), url: 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w2000' };
}
