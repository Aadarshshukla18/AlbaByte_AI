-- =====================================================================
-- CoreX AI - Phase 5 Schema (Prompt Library)
-- Safe to run multiple times in Supabase SQL Editor
-- =====================================================================

create table if not exists public.corex_prompts (
  id text primary key,
  user_id uuid not null,
  title text not null,
  content text not null,
  category text not null default 'My Prompts',
  is_favorite boolean not null default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_corex_prompts_user_id
  on public.corex_prompts (user_id, updated_at desc);

alter table public.corex_prompts enable row level security;

drop policy if exists "Users manage own prompts" on public.corex_prompts;
create policy "Users manage own prompts"
  on public.corex_prompts
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
