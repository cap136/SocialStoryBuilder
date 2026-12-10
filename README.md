# Social Story Builder

Build social stories page by page, add pictures, then present them on screen or print them.

**Live site:** https://cap136.github.io/SocialStoryBuilder/

## What it does
- **Starter stories** (Waiting My Turn, Fire Drill, Lunch in the Cafeteria, When Plans Change) or a blank story
- **Place backgrounds:** 19 drawn locations (classroom, cafeteria, hallway, bus, playground, gym, bathroom, nurse, home rooms, car, store, park…) or any photo as a background
- **Stickers:** put pictures on top of a place, then drag, resize, flip and layer them
- **📚 Library:** a shared picture library that lives in this repo (`library/`), organized by category, on every device. Starts with 48 pictograms; add your own (non-student) pictures from the site after connecting a GitHub key in 📚 Library → Settings
- **Draw:** a kid-friendly drawing pad for stickers (see-through background) or whole places (blank or colored on top of a place); saved in My drawings to reuse
- **Start from a place:** a ready-made, generic story frame for any location
- **Picture search right in the page:** ARASAAC pictograms, emoji, simple icons, Creative Commons photos, your own photos (upload or phone camera), or a pasted picture link
- **Fill empty pictures:** each page has a picture search word; one button adds a pictogram to every empty page
- **Sentence types** (Carol Gray): tag each page and see the describing-to-directing balance
- **{name}:** type `{name}` in any page and it is replaced with the student's name
- **Present mode:** full screen, arrow keys or swipe, read aloud
- **Print:** 1, 2 or 4 story pages per sheet, with picture credits added automatically
- **🔒 Drive photos:** connect a private Google Drive folder of student photos (see [connector/SETUP.md](connector/SETUP.md))
- **Book view:** open any story as a book (the **Open as a book** button, or **Book** on a story card). Read it like a real book (swipe or arrow keys, read-aloud), or tap **Edit** to build it Canva-style: tap anything to select it and drag to move it; corner dots resize, side dots stretch width or height on their own, the bottom handle turns. Pink guides show the page middle, and a floating toolbar has Edit, Color, Font, Copy, Forward, Back and Delete. You can pick several things at once (drag a box, or press and hold on a phone). Add pictures (the same picture search), drawings, places, shapes, text you type on the page, stickers, cut-out stickers, tape and notes. Page look and book themes come with a full color picker and about 30 fonts. There are undo and redo buttons, and Print gives one page per sheet. Each story picks its page shape: tall, wide or square. The words on each page are the story's words, so typing on the page changes the story. (`book.html`, `book.js`, `book.css`; same editor as the Home Hub cookbook scrapbook.)
- **☁ Sync:** keeps stories the same on every device through your own Google Sheet (see [sync/SETUP.md](sync/SETUP.md)). Student photos are never sent.
- **Save and share:** stories are saved in the browser (and in your Google Sheet when ☁ Sync is on); download a story file to back it up or share it, and import it on another device

## Picture licenses
- ARASAAC pictograms: CC BY-NC-SA (free for school and family use, credit required, not for selling). Credit is printed automatically.
- Emoji and icons come from open-source sets through Iconify.
- Photos come from Openverse; each photo's creator and license is saved and printed.
