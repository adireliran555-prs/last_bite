-- Last Bite - Complete Database Schema
-- Run this in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/ilvmoanvewripvvbffpy/sql

-- === Users ===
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

-- === Budget Configs ===
create table if not exists budget_configs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  platform text not null check (platform in ('cibus', 'tenbis', 'other')),
  budget_amount numeric not null check (budget_amount > 0),
  reset_period text not null check (reset_period in ('hourly', 'daily', 'weekly', 'monthly')),
  reset_day_of_week int check (reset_day_of_week between 0 and 6),
  reset_day_of_month int check (reset_day_of_month between 1 and 31),
  reset_hour int default 0 check (reset_hour between 0 and 23),
  reminder_frequency text default 'daily' check (reminder_frequency in ('hourly', 'daily', 'custom')),
  reminder_hours_before int[] default '{24,1}',
  auto_purchase_enabled boolean default false,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_budget_configs_user_id on budget_configs (user_id);
create index if not exists idx_budget_configs_active on budget_configs (is_active) where is_active = true;

-- === Budget Usage ===
create table if not exists budget_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  config_id uuid not null references budget_configs(id) on delete cascade,
  amount numeric not null check (amount > 0),
  description text,
  period_start timestamptz not null,
  reported_at timestamptz default now()
);
create index if not exists idx_budget_usage_user_id on budget_usage (user_id);
create index if not exists idx_budget_usage_config_id on budget_usage (config_id);
create index if not exists idx_budget_usage_period on budget_usage (config_id, period_start);

-- === Reminders Log ===
create table if not exists reminders_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  config_id uuid not null references budget_configs(id) on delete cascade,
  type text not null check (type in ('reminder', 'deadline_warning', 'daily_summary')),
  sent_at timestamptz default now(),
  period_end timestamptz not null
);
create index if not exists idx_reminders_log_config_period on reminders_log (config_id, period_end);
