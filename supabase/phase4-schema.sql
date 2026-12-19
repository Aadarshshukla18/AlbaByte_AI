-- =====================================================================
-- CoreX AI - Phase 4 Schema (Shared Chats & Message Feedback)
-- Safe to run multiple times in Supabase SQL Editor
-- =====================================================================

create table if not exists public.corex_shared_chats (
  id text primary key,
  user_id uuid not null,
  chat_id text not null,
  title text not null default 'Shared Conversation',
  messages jsonb not null default '[]'::jsonb,
  scope text not null default 'full',
  revoked boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz default now()
);

create index if not exists idx_corex_shared_chats_user_id
  on public.corex_shared_chats (user_id, created_at desc);

create table if not exists public.corex_message_feedback (
  id text primary key,
  user_id uuid not null,
  chat_id text not null,
  message_index integer not null,
  message_excerpt text default '',
  rating text not null check (rating in ('like', 'dislike')),
  reason text default '',
  updated_at timestamptz default now()
);

create index if not exists idx_corex_message_feedback_chat
  on public.corex_message_feedback (user_id, chat_id);

alter table public.corex_shared_chats enable row level security;
alter table public.corex_message_feedback enable row level security;

drop policy if exists "Users manage own shared chats" on public.corex_shared_chats;
create policy "Users manage own shared chats"
  on public.corex_shared_chats
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Public read active shared chats" on public.corex_shared_chats;
create policy "Public read active shared chats"
  on public.corex_shared_chats
  for select
  using (
    revoked = false
    and (expires_at is null or expires_at > now())
  );

drop policy if exists "Users manage own message feedback" on public.corex_message_feedback;
create policy "Users manage own message feedback"
  on public.corex_message_feedback
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
