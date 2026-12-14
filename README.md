# My Moto Log

A small phone web app to keep a log and maintenance record for one dirt bike.

- Two pages: a landing page (`index.html`) and the log (`log.html`).
- Plain HTML, CSS and JavaScript. No framework, no build step, no outside fonts or scripts.
- The log stays on each phone (browser storage). No accounts, no server, no tracking.
- Works with no signal after the first visit, and installs to the home screen.
- **Back up** saves the log as a file; **Restore** reads it back.
- Photos added to an entry stay on the phone, in each copy's own photo store, and a backup can hold them.

Everything that is specific to one bike is in `settings.js`. Its service intervals are taken from the bike maker's owner's manual; the source is noted in that file. This is an independent project and is not affiliated with or endorsed by any motorcycle manufacturer. Always follow your own owner's manual and dealer.

## One copy per family

Each family has its own copy of the app at its own link. Two files differ between copies. `settings.js` holds the title's name, the landing letters, the bike line, the schedule, and the names that copy uses for what it keeps on the phone. `manifest.webmanifest` holds the label under the home-screen icon. Every other file is the same in every copy. Those names are different for every copy, so two copies never see, change or clear each other's log, offline files or backups. Once a copy is in use, its storage names must never change.

## More than one bike

A copy whose `settings.js` lists more than one bike shows a pill at the top right of the log page. Each bike keeps its own hours, next due, history, parts and cost, own intervals and own reminders; nothing logged on one bike shows on the other. One backup file holds every bike. A copy with one bike shows no pill and keeps its log exactly as before.

## Releasing a change

Change the `VERSION` line in `sw.js` on every release, however small. Phones take a release as one whole set of files, on the visit after they first see it; without a new `VERSION` they keep the old set.
