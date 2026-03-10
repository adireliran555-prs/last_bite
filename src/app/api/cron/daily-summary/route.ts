import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { sendToChat } from '@/lib/telegram';
import {
  getPeriodBoundaries,
  getRemainingBudget,
  getTimeUntilReset,
  type BudgetConfig,
} from '@/lib/budget';

export async function GET(request: NextRequest) {
  return handleDailySummary(request);
}

export async function POST(request: NextRequest) {
  return handleDailySummary(request);
}

async function handleDailySummary(request: NextRequest) {
  if (process.env.DISABLE_CRON_JOBS === 'true') {
    return NextResponse.json({ success: true, message: 'Cron jobs disabled' });
  }

  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = createSupabaseAdminClient();
    const now = new Date();

    const { data: configs, error } = await supabase
      .from('budget_configs')
      .select('*, users!inner(telegram_chat_id)')
      .eq('is_active', true);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let summariesSent = 0;

    for (const row of configs || []) {
      const config = row as BudgetConfig & { users: { telegram_chat_id: string } };
      const chatId = config.users.telegram_chat_id;

      const { start } = getPeriodBoundaries(config, now);

      const { data: usages } = await supabase
        .from('budget_usage')
        .select('*')
        .eq('config_id', config.id)
        .gte('period_start', start.toISOString())
        .order('reported_at', { ascending: false });

      const remaining = getRemainingBudget(config, usages || []);
      const timeLeft = getTimeUntilReset(config, now);
      const totalUsed = config.budget_amount - remaining;
      const platformName =
        config.platform === 'cibus' ? 'Cibus' : config.platform === 'tenbis' ? '10bis' : config.platform;

      let message =
        `☀️ <b>Good Morning! Daily Budget Summary</b>\n\n` +
        `💳 <b>${platformName}</b>\n` +
        `💰 Remaining: <b>₪${remaining.toFixed(0)}</b> / ₪${config.budget_amount.toFixed(0)}\n` +
        `📊 Used: ₪${totalUsed.toFixed(0)}\n` +
        `⏳ Resets in: <b>${timeLeft.formatted}</b>\n`;

      if (remaining > 0 && timeLeft.minutes < 1440) {
        message += `\n⚠️ <b>Budget resets today!</b> Don't forget to use your remaining ₪${remaining.toFixed(0)}!`;
      } else if (remaining === 0) {
        message += `\n✅ Budget fully used this period. Great job!`;
      } else {
        message += `\n💡 Have a great day! Remember to track your food spending.`;
      }

      const sent = await sendToChat(chatId, message);
      if (sent) {
        await supabase.from('reminders_log').insert({
          user_id: config.user_id,
          config_id: config.id,
          type: 'daily_summary',
          period_end: getPeriodBoundaries(config, now).end.toISOString(),
        });
        summariesSent++;
      }
    }

    return NextResponse.json({
      success: true,
      configsChecked: configs?.length || 0,
      summariesSent,
    });
  } catch (error) {
    console.error('Daily summary error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
