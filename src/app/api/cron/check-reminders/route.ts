import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { sendToChat } from '@/lib/telegram';
import {
  getPeriodBoundaries,
  getRemainingBudget,
  getTimeUntilReset,
  shouldSendReminder,
  type BudgetConfig,
} from '@/lib/budget';

export async function GET(request: NextRequest) {
  return handleCheckReminders(request);
}

export async function POST(request: NextRequest) {
  return handleCheckReminders(request);
}

async function handleCheckReminders(request: NextRequest) {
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

    let remindersSent = 0;

    for (const row of configs || []) {
      const config = row as BudgetConfig & { users: { telegram_chat_id: string } };
      const chatId = config.users.telegram_chat_id;

      const { start, end } = getPeriodBoundaries(config, now);

      const { data: usages } = await supabase
        .from('budget_usage')
        .select('*')
        .eq('config_id', config.id)
        .gte('period_start', start.toISOString());

      const remaining = getRemainingBudget(config, usages || []);
      const { shouldRemind, urgency } = shouldSendReminder(config, remaining, now);

      if (!shouldRemind) continue;

      const { data: recentReminder } = await supabase
        .from('reminders_log')
        .select('id')
        .eq('config_id', config.id)
        .eq('period_end', end.toISOString())
        .gte('sent_at', new Date(now.getTime() - 30 * 60 * 1000).toISOString())
        .limit(1)
        .single();

      if (recentReminder) continue;

      const timeLeft = getTimeUntilReset(config, now);
      const platformName =
        config.platform === 'cibus' ? 'Cibus' : config.platform === 'tenbis' ? '10bis' : config.platform;

      const urgencyEmoji =
        urgency === 'critical' ? '🚨' : urgency === 'high' ? '🔴' : urgency === 'medium' ? '🟡' : '🔔';

      const message =
        `${urgencyEmoji} <b>Budget Reminder!</b>\n\n` +
        `💳 ${platformName}\n` +
        `💰 Remaining: <b>₪${remaining.toFixed(0)}</b> / ₪${config.budget_amount.toFixed(0)}\n` +
        `⏳ Resets in: <b>${timeLeft.formatted}</b>\n\n` +
        (urgency === 'critical'
          ? `🚨 <b>Last chance!</b> Use your budget now or you'll lose ₪${remaining.toFixed(0)}!`
          : urgency === 'high'
            ? `⚠️ Time is running out! Don't forget to use your budget.`
            : `💡 Remember to use your food budget before it resets.`);

      const sent = await sendToChat(chatId, message);
      if (sent) {
        await supabase.from('reminders_log').insert({
          user_id: config.user_id,
          config_id: config.id,
          type: urgency === 'critical' ? 'deadline_warning' : 'reminder',
          period_end: end.toISOString(),
        });
        remindersSent++;
      }
    }

    return NextResponse.json({
      success: true,
      configsChecked: configs?.length || 0,
      remindersSent,
    });
  } catch (error) {
    console.error('Check reminders error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
