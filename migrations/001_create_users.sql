create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  telegram_chat_id text unique not null,
  telegram_username text,
  display_name text,
  timezone text default 'Asia/Jerusalem',
  setup_state jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_users_telegram_chat_id on users (telegram_chat_id);
