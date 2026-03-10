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
