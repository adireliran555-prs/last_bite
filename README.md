# Last Bite

Never lose your employee food budget again. Last Bite tracks your Cibus/10bis spending and reminds you before your budget expires.

## Tech Stack

- **Next.js 16** (App Router) + TypeScript + Tailwind CSS
- **Supabase** (PostgreSQL, cron jobs, real-time)
- **Telegram Bot** (direct HTTP API)
- **OpenAI** (GPT-4o-mini for NL parsing, Whisper for voice)
- **Vercel** (deployment)

## Setup

### 1. Environment Variables

Copy `.env.example` or create `.env` with:

```
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
OPENAI_API_KEY=your-openai-key
TELEGRAM_CHAT_BOT_FAMILY=your-bot-token
TELEGRAM_BOT_USERNAME=your_bot_username
TELEGRAM_CHAT_ID=your-chat-id
NEXT_PUBLIC_APP_URL=http://localhost:3000
CRON_SECRET=your-cron-secret
DISABLE_CRON_JOBS=false
```

### 2. Database

Run the combined migration in the Supabase SQL Editor:

```
https://supabase.com/dashboard/project/<your-project-ref>/sql
```

Paste the contents of `migrations/000_all_tables.sql` and execute.

### 3. Install & Run

```bash
npm install
npm run dev
```

### 4. Set Telegram Webhook

After deploying (or using ngrok for local dev):

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook?url=<YOUR_APP_URL>/api/telegram-webhook"
```

### 5. Cron Jobs (Optional - Supabase Pro)

For automated reminders and daily summaries, run `migrations/005_create_cron_jobs.sql` in the SQL Editor. Replace `{{YOUR_APP_URL}}` and `{{CRON_SECRET}}` with your actual values.

## Bot Commands

| Command | Description |
|---------|-------------|
| `/start` | Register and welcome |
| `/setup` | Configure your food budget |
| `/status` | Check remaining budget |
| `/used [amount] [desc]` | Record spending |
| `/history` | View usage history |
| `/settings` | View/edit config |
| `/help` | All commands |

You can also send natural text ("spent 45 on shawarma") or voice messages.

## Architecture

```
src/
├── app/
│   ├── page.tsx                        # Landing page
│   ├── dashboard/page.tsx              # Web dashboard
│   └── api/
│       ├── telegram-webhook/route.ts   # Bot webhook handler
│       ├── budget/
│       │   ├── status/route.ts         # Budget status API
│       │   └── usage/route.ts          # Usage CRUD API
│       └── cron/
│           ├── check-reminders/route.ts
│           └── daily-summary/route.ts
├── lib/
│   ├── supabase/admin.ts               # Supabase admin client
│   ├── telegram.ts                     # Telegram API wrapper
│   ├── openai.ts                       # OpenAI integration
│   └── budget.ts                       # Budget calculation engine
migrations/
├── 000_all_tables.sql                  # Combined migration
├── 001-004_*.sql                       # Individual migrations
└── 005_create_cron_jobs.sql            # Optional cron setup
```
