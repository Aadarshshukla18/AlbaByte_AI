-- =====================================================================
-- CoreX AI - Projects, Project Files & Chat Management Schema
-- Safe to run multiple times in Supabase SQL Editor
-- =====================================================================

create table if not exists public.corex_projects (
  id text primary key,
  user_id uuid not null,
  name text not null,
  description text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_corex_projects_user_id
  on public.corex_projects (user_id, updated_at desc);

create table if not exists public.corex_project_files (
  id text primary key,
  project_id text not null references public.corex_projects(id) on delete cascade,
  user_id uuid not null,
  name text not null,
  mime_type text default 'application/octet-stream',
  size_bytes bigint default 0,
  text_content text default '',
  created_at timestamptz default now()
);

create index if not exists idx_corex_project_files_project_id
  on public.corex_project_files (project_id, user_id, created_at desc);

create table if not exists public.corex_chats (
  id text primary key,
  user_id uuid not null,
  project_id text references public.corex_projects(id) on delete set null,
  title text not null default 'New Chat',
  title_source text default 'auto',
  pinned boolean default false,
  locked boolean default false,
  archived boolean default false,
  messages jsonb default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_corex_chats_user_id
  on public.corex_chats (user_id, updated_at desc);

create index if not exists idx_corex_chats_project_id
  on public.corex_chats (project_id, user_id, updated_at desc);

alter table public.corex_projects enable row level security;
alter table public.corex_project_files enable row level security;
alter table public.corex_chats enable row level security;

drop policy if exists "Users manage own projects" on public.corex_projects;
create policy "Users manage own projects"
  on public.corex_projects
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own project files" on public.corex_project_files;
create policy "Users manage own project files"
  on public.corex_project_files
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own corex chats" on public.corex_chats;
create policy "Users manage own corex chats"
  on public.corex_chats
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
