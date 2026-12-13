# My Moto Log

A small phone web app to keep a log and maintenance record for one dirt bike.

- Two pages: a landing page (`index.html`) and the log (`log.html`).
- Plain HTML, CSS and JavaScript. No framework, no build step, no outside fonts or scripts.
- The log stays on each phone (browser storage). No accounts, no server, no tracking.
- Works with no signal after the first visit, and installs to the home screen.
- **Back up** saves the log as a file; **Restore** reads it back.

The service intervals in `schedule.js` are taken from the bike maker's owner's manual; the source is noted at the top of that file. This is an independent project and is not affiliated with or endorsed by any motorcycle manufacturer. Always follow your own owner's manual and dealer.
