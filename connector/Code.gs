/**
 * Social Story Builder – Drive Photos Connector
 * ------------------------------------------------
 * A tiny web app that lets the Social Story Builder pick photos from ONE
 * private Google Drive folder. Photos are never made public: the folder keeps
 * its normal Drive sharing, and only someone signed in to Google who is allowed
 * to open this web app can see them.
 *
 * SETUP (about 5 minutes) – see connector/SETUP.md in the GitHub repo.
 *   1. Paste the link to your photos folder below.
 *   2. Deploy → New deployment → Web app.
 *   3. Copy the /exec link into the Social Story Builder (⚙ Drive photos).
 *
 * Tip: put one subfolder per student inside the main folder. Each subfolder
 * shows up as a button, so you only see one student's photos at a time.
 */

// 1) Paste your folder link (or just its ID) between the quotes:
const FOLDER_LINK = 'PASTE_YOUR_FOLDER_LINK_HERE';

// 2) Sites allowed to receive photos. Leave as is unless you host the builder somewhere else.
const ALLOWED_ORIGINS = [
  'https://cap136.github.io',
];

const PAGE_SIZE = 24;

function doGet(e) {
  const origin = (e && e.parameter && e.parameter.origin) || '';
  const t = HtmlService.createTemplateFromFile('Picker');
  t.origin = ALLOWED_ORIGINS.indexOf(origin) >= 0 ? origin : '';
  return t.evaluate()
    .setTitle('Student Photos')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function folderId_() {
  const m = String(FOLDER_LINK).match(/[-\w]{25,}/);
  if (!m) throw new Error('Open the script and paste your photo folder link into FOLDER_LINK.');
  return m[0];
}

function rootFolder_() {
  return DriveApp.getFolderById(folderId_());
}

/** Folder name + list of subfolders (one per student, optional). */
function getFolders() {
  const root = rootFolder_();
  const subs = [];
  const it = root.getFolders();
  while (it.hasNext()) {
    const f = it.next();
    subs.push({ id: f.getId(), name: f.getName() });
  }
  subs.sort((a, b) => a.name.localeCompare(b.name));
  return { id: root.getId(), name: root.getName(), subfolders: subs };
}

/** One page of image files in a folder, with small thumbnails. */
function listImages(folderId, page) {
  const rootId = folderId_();
  const folder = DriveApp.getFolderById(folderId || rootId);
  if (!isInside_(folder, rootId)) throw new Error('That folder is not part of your photo folder.');
  const files = [];
  const it = folder.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (String(f.getMimeType()).indexOf('image/') === 0) files.push(f);
  }
  files.sort((a, b) => a.getName().localeCompare(b.getName()));
  const start = (page || 0) * PAGE_SIZE;
  const slice = files.slice(start, start + PAGE_SIZE).map(f => {
    let thumb = '';
    try {
      const b = f.getThumbnail();
      if (b) thumb = 'data:' + (b.getContentType() || 'image/png') + ';base64,' + Utilities.base64Encode(b.getBytes());
    } catch (err) {}
    return { id: f.getId(), name: f.getName().replace(/\.[^.]+$/, ''), thumb: thumb };
  });
  return { files: slice, total: files.length, more: start + PAGE_SIZE < files.length };
}

/** Full picture as a data URL (iPhone HEIC photos are converted through Drive's preview). */
function getImage(fileId) {
  const rootId = folderId_();
  const f = DriveApp.getFileById(fileId);
  const parents = f.getParents();
  let ok = false;
  while (parents.hasNext()) { if (isInside_(parents.next(), rootId)) { ok = true; break; } }
  if (!ok) throw new Error('That photo is not in your photo folder.');

  const type = String(f.getMimeType());
  const browserFriendly = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  let blob;
  if (browserFriendly.indexOf(type) >= 0 && f.getSize() < 15 * 1024 * 1024) {
    blob = f.getBlob();
  } else {
    // HEIC or very large photo: ask Drive for a 1200px preview instead.
    const meta = JSON.parse(UrlFetchApp.fetch(
      'https://www.googleapis.com/drive/v3/files/' + fileId + '?fields=thumbnailLink',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getContentText());
    if (!meta.thumbnailLink) throw new Error('Drive could not make a preview of this photo yet. Try a JPG or PNG.');
    blob = UrlFetchApp.fetch(meta.thumbnailLink.replace(/=s\d+$/, '=s1200'),
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getBlob();
  }
  return { name: f.getName().replace(/\.[^.]+$/, ''),
           dataUrl: 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

/** True if folder is the photo folder or somewhere inside it. */
function isInside_(folder, rootId) {
  const seen = {};
  const queue = [folder];
  while (queue.length) {
    const f = queue.shift();
    const id = f.getId();
    if (id === rootId) return true;
    if (seen[id]) continue;
    seen[id] = true;
    const ps = f.getParents();
    while (ps.hasNext()) queue.push(ps.next());
  }
  return false;
}
