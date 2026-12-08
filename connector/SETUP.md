# Drive Photos Connector: setup

This lets the Social Story Builder use photos from a **private** Google Drive folder (for example, photos of students or of your real classroom) without making those photos public.

## How it keeps photos private
- The photos stay in your Drive folder with its normal sharing. Nothing is made "anyone with the link."
- The connector is a small Google Apps Script web app that runs in **your** Google account. It is set to **Only myself**, so Google asks you to sign in and shows the photos only to you.
- The connector only reads that one folder (and folders inside it). It can't change or delete anything.
- It only sends a photo back to the Social Story Builder site (`https://cap136.github.io`). Other websites can't use it to pull your photos.
- No photos or folder links are stored on GitHub.

## What it doesn't protect
After you pick a photo, a **copy is saved inside the story in that browser** on that device. So:
- Use it on your own device or school-issued device, not a shared student computer.
- When you're done, use **🔒 Remove student photos** in the story settings, or delete the story.
- When you **Download story file**, choose OK to leave student photos out if you're sending the file to someone.
- Printouts and screen shares show the photo like any printed material.
- Follow your district's photo / media release rules for each student.

## Setup (about 5 minutes, one time)
1. **Make the folder.** In Google Drive, make a folder like `Story Photos`. Optional: put one subfolder per student inside it (`Sam`, `Ava`…). Each subfolder becomes a button in the picker. Copy the folder's link.
2. **Make the script.** Go to [script.new](https://script.new) (signed in to the Google account that owns the folder). Name the project `Story Photos Connector`.
3. **Paste the code.**
   - Replace everything in `Code.gs` with [Code.gs](Code.gs). Paste your folder link into `FOLDER_LINK` at the top.
   - Click **＋ → HTML**, name it `Picker` (exactly), and paste [Picker.html](Picker.html).
   - Click ⚙ **Project Settings** → check **Show "appsscript.json" manifest file**. Go back to the editor, open `appsscript.json`, and replace it with [appsscript.json](appsscript.json).
4. **Deploy.** Click **Deploy → New deployment** → gear icon → **Web app**.
   - Execute as: **Me**
   - Who has access: **Only myself**
   - Click **Deploy**, then **Authorize access**. Google will show "Google hasn't verified this app". That's normal for your own script: click **Advanced → Go to Story Photos Connector** and **Allow**.
5. **Copy the Web app URL** (ends in `/exec`).
6. In the Social Story Builder, click **🔒 Drive photos** at the top, paste the link, and press **Save**. Press **Test it** to check.

## Using it
On any page: **Add picture → 🔒 Drive photos → Open my Drive photos**. A window opens with your folder; click a photo and it drops into the page. Private photos show a 🔒 in the editor.

## Changing the code later
Use **Deploy → Manage deployments → ✏ Edit → Version: New version → Deploy** so the link stays the same.
