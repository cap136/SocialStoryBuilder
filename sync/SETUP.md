# Story Sync: setup (about 5 minutes, one time)

This keeps your stories the same on your phone, computer and any other device. Stories are saved in a Google Sheet in **your** Drive. The same setup also works for the Social Story Books site.

## What gets saved where
- **Saved to your Google Sheet ("Social Story Sync"):** each story's words, pages, places, pictures from the picture search, the book look and everything you add in the book (shapes, words, stickers, notes…).
- **Saved to your Drive folder ("Social Story Pictures"):** drawings, as small picture files. Anyone with a picture's link can view it, the same way an ARASAAC picture works.
- **Never sent:** student photos (🔒 Drive photos and photos you upload from a phone or computer). They stay only on the device where you added them, and they stay in the story there even when a newer copy comes in from another device.

## Steps
1. **Make the script.** Go to [script.new](https://script.new) while signed in to the Google account you want to keep the stories in. Name the project `Story Sync`.
2. **Paste the code.** Replace everything in `Code.gs` with [Code.gs](Code.gs). Click 💾 **Save**.
3. **Run setup once.** Choose `setup` in the function menu at the top and press ▶ **Run**. Google asks for permission:
   - **Review permissions** → pick your account → "Google hasn't verified this app" → **Advanced → Go to Story Sync** → **Allow**.
   - Open the **Execution log** at the bottom. Copy **Your sync word**. (Run `showSyncWord` any time to see it again.)
4. **Deploy.** Click **Deploy → New deployment** → gear icon → **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**. The site needs this to reach the script; the sync word keeps everyone else out.
   - Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).
5. **Connect each device.** In the Social Story Builder press **☁ Sync** at the top, paste the Web app URL and the sync word, then press **Save and sync now**. Do this once on each phone, tablet or computer.

## Using it
- Changes go to the sheet a couple of seconds after you make them. Newer copies come in when you open the site or come back to it.
- The ☁ button shows the last time it synced. Tap it to sync right away.
- A story you delete on one device is deleted on the others.
- Keep the sync word private, the same as a password. Anyone with both the link and the word could read your stories.

## Changing the code later
Use **Deploy → Manage deployments → ✏ Edit → Version: New version → Deploy** so the link stays the same.
