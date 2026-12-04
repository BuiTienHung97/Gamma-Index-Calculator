-- Run this SQL once in your Supabase Project -> SQL Editor
-- Creates the personal QA History table with strict Row Level Security (RLS)

create table if not exists public.gamma_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  ref_label text not null,
  eval_label text not null,
  criteria text not null,
  pass_rate double precision not null,
  gamma_mean double precision not null,
  gamma_max double precision not null,
  n_total integer not null,
  n_pass integer not null,
  notes text
);

alter table public.gamma_history enable row level security;

create policy "Users can view their own QA history"
  on public.gamma_history for select
  using (auth.uid() = user_id);

create policy "Users can insert their own QA history"
  on public.gamma_history for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own QA history"
  on public.gamma_history for delete
  using (auth.uid() = user_id);
