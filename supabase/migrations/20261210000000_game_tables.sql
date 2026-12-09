-- myPlan Simulator: tables for game sessions and the leaderboard.

-- One row per game. Only the Edge Functions (service role) can read or write it:
-- row-level security is on and there are no policies for the public.
create table public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  nickname text not null,
  created_at timestamptz not null default now(),
  challenge int not null default 0,          -- the next challenge to play (0-3)
  challenge_started_at timestamptz,          -- server time the current challenge opened
  results jsonb not null default '[]'::jsonb, -- points per challenge, worked out by the server
  total int not null default 0,
  finished_at timestamptz,
  prize_code text,                           -- secret, shown only to the winner's phone
  archived boolean not null default false    -- true after the leaderboard is reset
);
-- One play per phone (until the leaderboard is reset).
create unique index game_sessions_one_per_device on public.game_sessions (device_id) where not archived;

alter table public.game_sessions enable row level security;

-- The leaderboard. Anyone can read it; nobody but the Edge Functions can write to it.
create table public.scores (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.game_sessions (id) on delete cascade,
  nickname text not null,
  score int not null check (score between 0 and 4000),
  finished_at timestamptz not null default now(),
  archived boolean not null default false
);
create index scores_board on public.scores (archived, score desc, finished_at);

alter table public.scores enable row level security;

create policy "Anyone can read the current leaderboard"
  on public.scores for select
  to anon, authenticated
  using (not archived);

-- No insert, update or delete policies: the browser can't write scores.
revoke insert, update, delete on public.scores from anon, authenticated;
revoke all on public.game_sessions from anon, authenticated;

-- Send new scores to the leaderboard monitor as they happen.
alter publication supabase_realtime add table public.scores;
