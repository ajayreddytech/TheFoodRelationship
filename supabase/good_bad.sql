-- Run in the Supabase SQL editor, once. Stores the good / bad day log (Log, Calendar and Insights).

create table if not exists public.good_bad_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  result text not null check (result in ('good', 'bad')),
  approx_time text,
  chain jsonb not null default '[]'::jsonb,
  root_cause text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.good_bad_days enable row level security;
drop policy if exists "own good_bad_days" on public.good_bad_days;
create policy "own good_bad_days" on public.good_bad_days for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.good_bad_days to authenticated;

-- The edited heading text on the Log screen (one row per user).
create table if not exists public.good_bad_intro (
  user_id uuid primary key references auth.users(id) on delete cascade,
  question text not null default '',
  sub text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.good_bad_intro enable row level security;
drop policy if exists "own good_bad_intro" on public.good_bad_intro;
create policy "own good_bad_intro" on public.good_bad_intro for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.good_bad_intro to authenticated;
