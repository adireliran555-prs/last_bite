create table if not exists reminders_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  config_id uuid not null references budget_configs(id) on delete cascade,
  type text not null check (type in ('reminder', 'deadline_warning', 'daily_summary')),
  sent_at timestamptz default now(),
  period_end timestamptz not null
);

create index if not exists idx_reminders_log_config_period on reminders_log (config_id, period_end);
