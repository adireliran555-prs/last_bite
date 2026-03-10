-- OPTIONAL: Only run if your Supabase plan supports pg_cron + pg_net (Pro plan+)
-- Replace {{YOUR_APP_URL}} with your deployed Vercel URL

-- Enable extensions
create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- Check reminders every 15 minutes
select cron.schedule(
  'last-bite-check-reminders',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := '{{YOUR_APP_URL}}/api/cron/check-reminders',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer {{CRON_SECRET}}"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) as request_id;
  $$
);

-- Daily summary at 7:00 AM Israel time (4:00 AM UTC)
select cron.schedule(
  'last-bite-daily-summary',
  '0 4 * * *',
  $$
  select net.http_post(
    url := '{{YOUR_APP_URL}}/api/cron/daily-summary',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer {{CRON_SECRET}}"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) as request_id;
  $$
);
