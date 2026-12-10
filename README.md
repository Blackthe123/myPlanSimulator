# myPlan Simulator

A short phone game for the ACT student ambassadors' stall at UNSW O-Week and Open Day.
Students scan a QR code, play four planning challenges in a practice version of myPlan for
Electrical Engineering, and score points for progress and speed. The top 10 show on a
leaderboard on the stall monitor, and anyone over the prize score shows their screen to an ambassador for a prize.

It costs $0 to run: the pages are on **GitHub Pages** and the scores are in **Supabase** (free plan).

## Pages

| Page | What it is for |
| --- | --- |
| `index.html` | The game, opened from the QR code on students' phones |
| `leaderboard.html` | Top 10 and a QR code, full screen on the stall monitor. Updates live |
| `poster.html` | A printable A4 poster with the QR code |
| `qr.svg` | The QR code on its own |

Live address: https://blackthe123.github.io/myPlanSimulator/

## How it works

```
Phone (GitHub Pages)                         Supabase
--------------------                         --------
Start  -- nickname ------------------------> start-game     checks nickname, opens a game session
Open a challenge  ------------------------->  start-game     starts the server's clock for it
Play: add / move / remove courses (recorded on the phone)
"I'm done" -- list of what the player did -> submit-score   replays it against the rules, works out
                                                             the points, saves the score after the last one
Leaderboard monitor <-- live updates -------  scores table   anyone can read, only the functions can write
```

### Stopping cheating

- **The phone never sends a score.** It sends what the player did. The `submit-score` Edge Function
  replays those actions against the same rules the game uses (`supabase/functions/_shared/rules.js`)
  and works out the points itself.
- **Time is measured by the server.** The clock starts when the challenge opens on the server, so a
  phone can't claim it was faster.
- **The browser can't write scores.** Row-level security lets anyone read the leaderboard but blocks
  every insert and update except from the Edge Functions. Prize codes are kept in a table the
  public can't read.
- **Extra checks:** moves that are impossible in the game are refused, changes less than 0.15 s
  apart are refused as not human, each challenge can be scored once and only in order, the total
  can't pass 4,000, and one finished game per phone.
- **Known gaps (fine for a stall):** clearing the browser's data gives another play, and the 50-point
  penalty for trying to change a past term is reported by the phone, so a cheater could skip it.
  The "not offered" trap is checked by the server.

## Where things are

| Path | What it is |
| --- | --- |
| `site/` | The pages, styles and game screens |
| `supabase/functions/_shared/game-data.js` | Courses, terms, challenges and scoring numbers. **Edit challenges here** |
| `supabase/functions/_shared/rules.js` | The rules, used by both the phone and the server |
| `supabase/functions/_shared/game-server.js` | What the two Edge Functions do |
| `supabase/functions/start-game/`, `submit-score/` | The Edge Functions |
| `supabase/migrations/` | The database tables and security rules |
| `config.json` | Supabase address and public key, and the game's address (for the QR code) |
| `scripts/` | Build, local server, and an in-memory stand-in for Supabase |
| `tests/` | Scoring and anti-cheat tests |

## Set up (once)

1. **Supabase project.** Create a free project at supabase.com.
2. **Tables.** In the Supabase dashboard, open SQL Editor, paste in
   `supabase/migrations/20261210000000_game_tables.sql` and run it.
3. **Edge Functions.** With the [Supabase CLI](https://supabase.com/docs/guides/cli):
   ```
   supabase login
   supabase link --project-ref YOUR-PROJECT-REF
   supabase functions deploy start-game
   supabase functions deploy submit-score
   ```
   `supabase/config.toml` turns off the login check for both functions, since the game has no logins.
4. **Config.** Put the project URL and the publishable (or anon) key from Project Settings > API
   into `config.json`. That key is meant to be public: row-level security protects the data.
   Never put the service role or secret key in this repo.
5. **GitHub Pages.** In the repo, Settings > Pages > Source: **GitHub Actions**. Every push to
   `main` then tests, builds and publishes the site (`.github/workflows/pages.yml`).

## Run it on your computer

```
npm install
npm run dev            # uses the Supabase project in config.json (same setup as the day)
npm run dev:offline    # no Supabase needed: scores kept in memory
npm test               # scoring and anti-cheat tests
```

Then open http://localhost:3000.

## Before the stall

- A few days before: open the Supabase dashboard so the project is awake. Free projects pause after
  a week without use (Supabase emails first); press **Resume project** if it is paused.
- On the day: play one game to wake everything up, then reset the leaderboard (below).
- Scan the printed QR code on a few phones (iPhone and Android) using **mobile data, not UNSW Wi-Fi**.
- Check the leaderboard monitor updates when a game finishes.

## Reset the leaderboard

In the Supabase SQL Editor (old scores are kept, just hidden, and every phone can play again):

```sql
update scores set archived = true where not archived;
update game_sessions set archived = true where not archived;
```

## Scoring

Each challenge is worth up to 1,000 points: up to 700 for progress and up to 300 for speed.
The speed bonus falls a little faster each second (30 s keeps about 292, 90 s about 225,
3 minutes 0) and is scaled by progress, so a fast wrong answer earns nothing. Traps cost
50 points each: pressing OK on the "not offered" popup, or trying to move or remove a course
in a past term. Prize at 2,500 points (`PRIZE_SCORE` in `game-data.js`). Ties go to whoever
finished first. Rude nicknames are blocked (`nickname-filter.js`).

## Challenges: Adam's story

The four challenges follow Adam, a made-up international student on a student visa in the
Bachelor of Engineering (Honours) in Electrical Engineering (3707), starting Term 1 2025
(from the Courses tab of the "myPlan Simulation Game" doc). Defined in
`supabase/functions/_shared/game-data.js`.

1. **Adam builds his first term** (Term 1 2025): add DESN1000, ELEC1111 and MATH1131 (or MATH1141).
2. **Adam retakes ELEC1111** (Term 2 2025): he failed it, so ELEC2141, ELEC2134 and ELEC2133 have
   red tags. Fit ELEC1111 back in without breaking other prerequisites or the 18 UoC limit.
3. **Adam's thesis in the new calendar** (late 2027): starting thesis in Term 3 2027 means the
   new ELEC4120 and ELEC4121, not ELEC4951 to 4953, and nothing can stay in 2028 terms.
4. **Adam finishes before his visa ends** (31 July 2028): ten courses across Term 3 2027,
   Summer 2028, Semester 1 2028 (30 UoC overload) and Winter 2028. Only one schedule works:
   `tests/one-schedule.test.mjs` tries every arrangement to prove it.

The screen copies myPlan's Plan your Path page. Course names, slots and UoC follow the Courses
tab. Prerequisites and offerings it marks "to confirm", and every 2028 offering, are
**made up** and need checking with the EET school.

**Deploying a change to the challenges:** the Edge Functions keep their own copy of the rules
and data, so redeploy both functions after editing `game-data.js` or `rules.js`.
