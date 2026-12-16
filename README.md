# Mental Math Trainer

Personal PWA. One button: it decides whether you play a round, take a lesson, or do a bonus set.

Files: index.html (layout + styles), engine.js (problems, Benjamin-based methods, lessons, progression),
app.js (screens), sw.js (offline), manifest + icons.

## Deploy to GitHub Pages
1. New repo (e.g. `mental-math`), upload all files to the root.
2. Settings → Pages → Deploy from a branch → `main`, `/ (root)`.
3. Open https://<username>.github.io/mental-math/ on your phone.
4. iPhone: Share → Add to Home Screen. Android: menu → Install app.

## Updating
Replace the files, then bump `VERSION` in `sw.js` so the installed app picks them up on the next launch.
Your progress is stored on the phone and survives updates.

## Backups
Stats/Backup link on the home screen → Save file. Restore merges, so doing it twice is safe.
