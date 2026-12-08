# myPlan Simulator

A short phone game for the ACT student ambassadors' stall at UNSW O-Week and Open Day.
Students scan a QR code, play four planning challenges in a practice version of myPlan for
Electrical Engineering, and score points for progress and speed. The top 10 show on a
leaderboard on the stall monitor, and anyone over the prize score gets a prize code.

## Pages

| Page | What it is for |
| --- | --- |
| `/` | The game, opened from the QR code on students' phones |
| `/leaderboard` | Top 10 and a QR code, full screen on the stall monitor. Refreshes every 3 seconds |
| `/poster` | A printable A4 poster with the QR code |
| `/qr.svg` | The QR code on its own |

## Run it

```
npm install
npm start
```

Then open http://localhost:3000. Settings, all optional:

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | 3000 | Port to listen on |
| `PUBLIC_URL` | the address the page was opened on | The game's public address, used in the QR code. Set this once it is hosted |
| `PRIZE_SCORE` | 2500 | Points needed for a prize (best possible is 4000) |
| `ADMIN_KEY` | none | Needed to reset the leaderboard |

Reset the leaderboard between days (old scores are kept in `data/`):

```
curl -X POST https://YOUR-URL/api/reset -H "Content-Type: application/json" -d '{"key":"YOUR_ADMIN_KEY"}'
```

## Scoring

Each challenge is worth up to 1,000 points: up to 700 for progress and up to 300 for speed.
The speed bonus falls a little faster each second (30 s keeps about 292, 90 s about 225,
3 minutes 0) and is scaled by progress, so a fast wrong answer earns nothing. Traps cost
50 points each: pressing OK on the "not offered" popup, or trying to move or remove a course
in a past term. One play per phone; ties go to whoever finished first. Rude nicknames are
blocked (`nickname-filter.js`).

## Challenges

Defined in `public/challenges.js`:

1. **Build your first year**: add nine courses from search across Terms 1 to 3 2027.
2. **Fix the missing prerequisite**: a plan full of red tags because ELEC1111 was skipped.
3. **Move to semesters**: move courses out of 2028 terms that no longer run and switch to
   the new thesis courses (start T3 2027: ELEC4120 then ELEC4121, per the EET transition draft).
4. **Finish on time**: six courses, two per period, and only one order works.

The screen copies myPlan's Plan your Path page: term cards, "+ Add to" with course search,
red "Prereqs or coreqs missing" and "Not offered" tags, drag to move, green banners and the
course detail panel. Course names, offerings and UoC limits are **sample data**.

## Notes

- Scores are kept in `data/scores.json`, so the host needs a disk that survives restarts.
- The score is worked out on the phone, so a determined player could fake one. Fine for a stall; the
  prize code on the phone screen is what ambassadors check.
