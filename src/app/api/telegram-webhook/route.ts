import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { sendToChat, editMessage, answerCallbackQuery, getFileUrl, escapeHtml } from '@/lib/telegram';
import { parseUsageText, transcribeVoice } from '@/lib/openai';
import {
  getPeriodBoundaries,
  getRemainingBudget,
  getTimeUntilReset,
  formatBudgetStatus,
  type BudgetConfig,
} from '@/lib/budget';

const BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || '';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body.callback_query) {
      await handleCallback(body.callback_query);
      return NextResponse.json({ ok: true });
    }

    const message = body.message;
    if (!message) return NextResponse.json({ ok: true });

    const chatId = String(message.chat.id);
    const username = message.from?.username || '';
    const displayName =
      [message.from?.first_name, message.from?.last_name]
        .filter(Boolean)
        .join(' ') || username;

    if (message.voice) {
      await handleVoice(chatId, message.voice.file_id, username, displayName);
      return NextResponse.json({ ok: true });
    }

    if (!message.text) return NextResponse.json({ ok: true });

    const text = message.text.trim();
    const botSuffix = BOT_USERNAME ? `@${BOT_USERNAME}` : '';

    if (text === '/start' || text === `/start${botSuffix}`) {
      await handleStart(chatId, username, displayName);
    } else if (text === '/setup' || text === `/setup${botSuffix}`) {
      await handleSetup(chatId);
    } else if (text === '/status' || text === `/status${botSuffix}`) {
      await handleStatus(chatId);
    } else if (text.startsWith('/used')) {
      await handleUsed(chatId, text);
    } else if (text === '/history' || text === `/history${botSuffix}`) {
      await handleHistory(chatId);
    } else if (text === '/settings' || text === `/settings${botSuffix}`) {
      await handleSettings(chatId);
    } else if (text === '/help' || text === `/help${botSuffix}`) {
      await handleHelp(chatId);
    } else if (!text.startsWith('/')) {
      await handleFreeText(chatId, text, username, displayName);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ ok: true });
  }
}

async function handleStart(chatId: string, username: string, displayName: string) {
  const supabase = createSupabaseAdminClient();

  const { data: existing } = await supabase
    .from('users')
    .select('id')
    .eq('telegram_chat_id', chatId)
    .single();

  if (!existing) {
    await supabase.from('users').insert({
      telegram_chat_id: chatId,
      telegram_username: username,
      display_name: displayName,
    });
  }

  await sendToChat(
    chatId,
    `🍽 <b>Welcome to Last Bite!</b>\n\n` +
      `I help you track your employee food budget (Cibus, 10bis) so you never lose money when it expires.\n\n` +
      `<b>Get started:</b>\n` +
      `1️⃣ /setup — Configure your food budget\n` +
      `2️⃣ /used — Report when you spend\n` +
      `3️⃣ /status — Check your remaining budget\n\n` +
      `I'll remind you before your budget resets so you can use every last shekel! 💪\n\n` +
      `Type /help for all commands.`
  );
}

async function handleSetup(chatId: string) {
  const supabase = createSupabaseAdminClient();
  const user = await getOrCreateUser(supabase, chatId);
  if (!user) return;

  await supabase
    .from('users')
    .update({ setup_state: { step: 'platform' } })
    .eq('id', user.id);

  await sendToChat(
    chatId,
    `⚙️ <b>Budget Setup</b>\n\nWhich food benefit platform do you use?`,
    [
      [
        { text: '🟠 Cibus', callback_data: 'setup:platform:cibus' },
        { text: '🔵 10bis', callback_data: 'setup:platform:tenbis' },
        { text: '📦 Other', callback_data: 'setup:platform:other' },
      ],
    ]
  );
}

async function handleCallback(callback: {
  id: string;
  message: { chat: { id: number }; message_id: number };
  data: string;
}) {
  const chatId = String(callback.message.chat.id);
  const messageId = callback.message.message_id;
  const data = callback.data;

  await answerCallbackQuery(callback.id);

  const supabase = createSupabaseAdminClient();
  const user = await getOrCreateUser(supabase, chatId);
  if (!user) return;

  if (data.startsWith('setup:platform:')) {
    const platform = data.replace('setup:platform:', '');
    const platformName =
      platform === 'cibus' ? 'Cibus' : platform === 'tenbis' ? '10bis' : 'Other';

    await supabase
      .from('users')
      .update({ setup_state: { step: 'amount', platform } })
      .eq('id', user.id);

    await editMessage(
      chatId,
      messageId,
      `⚙️ <b>Budget Setup</b>\n\n✅ Platform: <b>${platformName}</b>\n\n💰 Enter your budget amount in NIS (just the number):\nExample: <code>150</code>`
    );
  } else if (data.startsWith('setup:period:')) {
    const period = data.replace('setup:period:', '');
    const state = user.setup_state;
    if (!state) return;

    if (period === 'weekly') {
      await supabase
        .from('users')
        .update({ setup_state: { ...state, step: 'day_of_week', reset_period: period } })
        .eq('id', user.id);

      await editMessage(chatId, messageId, `⚙️ <b>Budget Setup</b>\n\nWhich day does your weekly budget reset?`, [
        [
          { text: 'Sun', callback_data: 'setup:dow:0' },
          { text: 'Mon', callback_data: 'setup:dow:1' },
          { text: 'Tue', callback_data: 'setup:dow:2' },
          { text: 'Wed', callback_data: 'setup:dow:3' },
        ],
        [
          { text: 'Thu', callback_data: 'setup:dow:4' },
          { text: 'Fri', callback_data: 'setup:dow:5' },
          { text: 'Sat', callback_data: 'setup:dow:6' },
        ],
      ]);
    } else if (period === 'monthly') {
      await supabase
        .from('users')
        .update({ setup_state: { ...state, step: 'day_of_month', reset_period: period } })
        .eq('id', user.id);

      await editMessage(
        chatId,
        messageId,
        `⚙️ <b>Budget Setup</b>\n\nWhich day of the month does your budget reset?\nType the day number (1-28):`
      );
    } else {
      await supabase
        .from('users')
        .update({ setup_state: { ...state, step: 'reminder', reset_period: period } })
        .eq('id', user.id);

      await showReminderOptions(chatId, messageId);
    }
  } else if (data.startsWith('setup:dow:')) {
    const dow = parseInt(data.replace('setup:dow:', ''));
    const state = user.setup_state;
    if (!state) return;

    await supabase
      .from('users')
      .update({ setup_state: { ...state, step: 'reminder', reset_day_of_week: dow } })
      .eq('id', user.id);

    await showReminderOptions(chatId, messageId);
  } else if (data.startsWith('setup:reminder:')) {
    const frequency = data.replace('setup:reminder:', '');
    const state = user.setup_state;
    if (!state) return;

    const reminderHours =
      frequency === 'hourly'
        ? [1]
        : frequency === 'frequent'
          ? [24, 6, 1]
          : [24, 1];

    const { error } = await supabase.from('budget_configs').insert({
      user_id: user.id,
      platform: state.platform,
      budget_amount: state.amount,
      reset_period: state.reset_period,
      reset_day_of_week: state.reset_day_of_week || null,
      reset_day_of_month: state.reset_day_of_month || null,
      reset_hour: 0,
      reminder_frequency: frequency === 'frequent' ? 'custom' : frequency,
      reminder_hours_before: reminderHours,
      is_active: true,
    });

    await supabase.from('users').update({ setup_state: null }).eq('id', user.id);

    if (error) {
      await editMessage(chatId, messageId, `❌ Error saving config: ${error.message}`);
      return;
    }

    const platformName =
      state.platform === 'cibus' ? 'Cibus' : state.platform === 'tenbis' ? '10bis' : 'Other';

    await editMessage(
      chatId,
      messageId,
      `✅ <b>Setup Complete!</b>\n\n` +
        `💳 Platform: <b>${platformName}</b>\n` +
        `💰 Budget: <b>₪${state.amount}</b>\n` +
        `🔄 Resets: <b>${state.reset_period}</b>\n` +
        `⏰ Reminders: <b>${frequency}</b>\n\n` +
        `You're all set! Use /used to report spending, /status to check your budget.`
    );
  } else if (data.startsWith('delete_usage:')) {
    const usageId = data.replace('delete_usage:', '');
    const { error } = await supabase.from('budget_usage').delete().eq('id', usageId);
    await editMessage(
      chatId,
      messageId,
      error ? '❌ Error deleting entry' : '🗑 Usage entry deleted'
    );
  } else if (data.startsWith('delete_config:')) {
    const configId = data.replace('delete_config:', '');
    const { error } = await supabase
      .from('budget_configs')
      .update({ is_active: false })
      .eq('id', configId);
    await editMessage(
      chatId,
      messageId,
      error ? '❌ Error removing config' : '🗑 Budget config deactivated. Use /setup to create a new one.'
    );
  }
}

async function showReminderOptions(chatId: string, messageId: number) {
  await editMessage(
    chatId,
    messageId,
    `⚙️ <b>Budget Setup</b>\n\nHow often should I remind you?`,
    [
      [
        { text: '⏰ Every hour', callback_data: 'setup:reminder:hourly' },
        { text: '📅 Daily', callback_data: 'setup:reminder:daily' },
      ],
      [
        { text: '🔔 Frequent (24h, 6h, 1h before)', callback_data: 'setup:reminder:frequent' },
      ],
    ]
  );
}

async function handleFreeText(chatId: string, text: string, username: string, displayName: string) {
  const supabase = createSupabaseAdminClient();
  const user = await getOrCreateUser(supabase, chatId, username, displayName);
  if (!user) return;

  if (user.setup_state) {
    await handleSetupInput(chatId, text, user, supabase);
    return;
  }

  await handleUsageFromText(chatId, text, user, supabase);
}

async function handleSetupInput(
  chatId: string,
  text: string,
  user: { id: string; setup_state: Record<string, unknown> | null },
  supabase: ReturnType<typeof createSupabaseAdminClient>
) {
  const state = user.setup_state;
  if (!state) return;

  if (state.step === 'amount') {
    const amount = parseFloat(text.replace(/[^\d.]/g, ''));
    if (isNaN(amount) || amount <= 0) {
      await sendToChat(chatId, '❌ Please enter a valid number. Example: <code>150</code>');
      return;
    }

    await supabase
      .from('users')
      .update({ setup_state: { ...state, step: 'period', amount } })
      .eq('id', user.id);

    await sendToChat(
      chatId,
      `⚙️ <b>Budget Setup</b>\n\n✅ Budget: <b>₪${amount}</b>\n\n🔄 How often does your budget reset?`,
      [
        [
          { text: '⏱ Hourly', callback_data: 'setup:period:hourly' },
          { text: '📅 Daily', callback_data: 'setup:period:daily' },
        ],
        [
          { text: '📆 Weekly', callback_data: 'setup:period:weekly' },
          { text: '🗓 Monthly', callback_data: 'setup:period:monthly' },
        ],
      ]
    );
  } else if (state.step === 'day_of_month') {
    const day = parseInt(text);
    if (isNaN(day) || day < 1 || day > 28) {
      await sendToChat(chatId, '❌ Please enter a day between 1 and 28.');
      return;
    }

    await supabase
      .from('users')
      .update({ setup_state: { ...state, step: 'reminder', reset_day_of_month: day } })
      .eq('id', user.id);

    await sendToChat(
      chatId,
      `⚙️ <b>Budget Setup</b>\n\nHow often should I remind you?`,
      [
        [
          { text: '⏰ Every hour', callback_data: 'setup:reminder:hourly' },
          { text: '📅 Daily', callback_data: 'setup:reminder:daily' },
        ],
        [
          { text: '🔔 Frequent (24h, 6h, 1h before)', callback_data: 'setup:reminder:frequent' },
        ],
      ]
    );
  }
}

async function handleUsageFromText(
  chatId: string,
  text: string,
  user: { id: string },
  supabase: ReturnType<typeof createSupabaseAdminClient>
) {
  const config = await getActiveConfig(supabase, user.id);
  if (!config) {
    await sendToChat(
      chatId,
      `❌ No budget configured yet. Use /setup to get started!`
    );
    return;
  }

  await sendToChat(chatId, '🔄 Processing...');

  const parsed = await parseUsageText(text);
  if (!parsed || !parsed.amount) {
    await sendToChat(
      chatId,
      `❌ Couldn't understand that. Try:\n<code>/used 50 lunch at café</code>\nor just type the amount: <code>45</code>`
    );
    return;
  }

  await recordUsage(chatId, config, user.id, parsed.amount, parsed.description, supabase);
}

async function handleUsed(chatId: string, text: string) {
  const supabase = createSupabaseAdminClient();
  const user = await getOrCreateUser(supabase, chatId);
  if (!user) return;

  const config = await getActiveConfig(supabase, user.id);
  if (!config) {
    await sendToChat(chatId, `❌ No budget configured yet. Use /setup to get started!`);
    return;
  }

  const parts = text.replace(/^\/used\s*/, '').trim();
  if (!parts) {
    await sendToChat(
      chatId,
      `💡 Usage:\n<code>/used 50</code>\n<code>/used 45 lunch at Aroma</code>\nOr just type naturally: "spent 50 on shawarma"`
    );
    return;
  }

  const amountMatch = parts.match(/^(\d+(?:\.\d+)?)/);
  if (!amountMatch) {
    await handleUsageFromText(chatId, parts, user, supabase);
    return;
  }

  const amount = parseFloat(amountMatch[1]);
  const description = parts.slice(amountMatch[0].length).trim() || 'Food purchase';

  await recordUsage(chatId, config, user.id, amount, description, supabase);
}

async function recordUsage(
  chatId: string,
  config: BudgetConfig,
  userId: string,
  amount: number,
  description: string,
  supabase: ReturnType<typeof createSupabaseAdminClient>
) {
  const { start } = getPeriodBoundaries(config);

  const { data: inserted, error } = await supabase
    .from('budget_usage')
    .insert({
      user_id: userId,
      config_id: config.id,
      amount,
      description,
      period_start: start.toISOString(),
    })
    .select('id')
    .single();

  if (error) {
    await sendToChat(chatId, `❌ Error recording usage: ${error.message}`);
    return;
  }

  const { data: usages } = await supabase
    .from('budget_usage')
    .select('amount')
    .eq('config_id', config.id)
    .gte('period_start', start.toISOString());

  const totalUsed = (usages || []).reduce((s, u) => s + Number(u.amount), 0);
  const remaining = Math.max(0, config.budget_amount - totalUsed);
  const timeLeft = getTimeUntilReset(config);

  await sendToChat(
    chatId,
    `✅ <b>Recorded: ₪${amount}</b>\n` +
      `📝 ${escapeHtml(description)}\n\n` +
      `💰 Remaining: <b>₪${remaining.toFixed(0)}</b> / ₪${config.budget_amount.toFixed(0)}\n` +
      `⏳ Resets in: ${timeLeft.formatted}`,
    [[{ text: '🗑 Delete', callback_data: `delete_usage:${inserted.id}` }]]
  );
}

async function handleStatus(chatId: string) {
  const supabase = createSupabaseAdminClient();
  const user = await getOrCreateUser(supabase, chatId);
  if (!user) return;

  const config = await getActiveConfig(supabase, user.id);
  if (!config) {
    await sendToChat(chatId, `❌ No budget configured. Use /setup first!`);
    return;
  }

  const { start } = getPeriodBoundaries(config);
  const { data: usages } = await supabase
    .from('budget_usage')
    .select('*')
    .eq('config_id', config.id)
    .gte('period_start', start.toISOString())
    .order('reported_at', { ascending: false });

  const remaining = getRemainingBudget(config, usages || []);
  const statusMsg = formatBudgetStatus(config, remaining, usages || []);

  if (usages && usages.length > 0) {
    const recentLines = usages
      .slice(0, 5)
      .map(
        (u) =>
          `  • ₪${Number(u.amount).toFixed(0)} — ${escapeHtml(u.description || 'Food')}`
      )
      .join('\n');
    await sendToChat(chatId, statusMsg + `\n\n📋 <b>Recent:</b>\n${recentLines}`);
  } else {
    await sendToChat(chatId, statusMsg + `\n\n✨ No spending recorded this period.`);
  }
}

async function handleHistory(chatId: string) {
  const supabase = createSupabaseAdminClient();
  const user = await getOrCreateUser(supabase, chatId);
  if (!user) return;

  const config = await getActiveConfig(supabase, user.id);
  if (!config) {
    await sendToChat(chatId, `❌ No budget configured. Use /setup first!`);
    return;
  }

  const { data: usages } = await supabase
    .from('budget_usage')
    .select('*')
    .eq('config_id', config.id)
    .order('reported_at', { ascending: false })
    .limit(15);

  if (!usages || usages.length === 0) {
    await sendToChat(chatId, `📋 No usage history yet. Use /used to record spending.`);
    return;
  }

  const lines = usages.map((u) => {
    const date = new Date(u.reported_at).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      timeZone: 'Asia/Jerusalem',
    });
    return `${date} — ₪${Number(u.amount).toFixed(0)} — ${escapeHtml(u.description || 'Food')}`;
  });

  const total = usages.reduce((s, u) => s + Number(u.amount), 0);
  await sendToChat(
    chatId,
    `📋 <b>Usage History</b> (last ${usages.length})\n\n${lines.join('\n')}\n\n💰 Total: ₪${total.toFixed(0)}`
  );
}

async function handleSettings(chatId: string) {
  const supabase = createSupabaseAdminClient();
  const user = await getOrCreateUser(supabase, chatId);
  if (!user) return;

  const config = await getActiveConfig(supabase, user.id);
  if (!config) {
    await sendToChat(chatId, `❌ No budget configured. Use /setup first!`);
    return;
  }

  const platformName =
    config.platform === 'cibus'
      ? 'Cibus'
      : config.platform === 'tenbis'
        ? '10bis'
        : config.platform;

  await sendToChat(
    chatId,
    `⚙️ <b>Current Settings</b>\n\n` +
      `💳 Platform: <b>${platformName}</b>\n` +
      `💰 Budget: <b>₪${config.budget_amount}</b>\n` +
      `🔄 Reset: <b>${config.reset_period}</b>\n` +
      `⏰ Reminder: <b>${config.reminder_frequency}</b>\n` +
      `🛒 Auto-purchase: <b>${config.auto_purchase_enabled ? 'On' : 'Off'}</b>\n\n` +
      `Use /setup to create a new config, or tap below to remove this one.`,
    [[{ text: '🗑 Remove Config', callback_data: `delete_config:${config.id}` }]]
  );
}

async function handleHelp(chatId: string) {
  await sendToChat(
    chatId,
    `🍽 <b>Last Bite — Commands</b>\n\n` +
      `🟢 /start — Welcome & register\n` +
      `⚙️ /setup — Configure your food budget\n` +
      `💰 /status — Check remaining budget\n` +
      `📝 /used [amount] [desc] — Record spending\n` +
      `📋 /history — View usage history\n` +
      `🔧 /settings — View/edit your config\n` +
      `❓ /help — This help message\n\n` +
      `💡 <b>Tips:</b>\n` +
      `• Just type naturally: "spent 45 on shawarma"\n` +
      `• Send a voice message to log spending\n` +
      `• I'll remind you before your budget resets!`
  );
}

async function handleVoice(chatId: string, fileId: string, username: string, displayName: string) {
  const supabase = createSupabaseAdminClient();
  const user = await getOrCreateUser(supabase, chatId, username, displayName);
  if (!user) return;

  const config = await getActiveConfig(supabase, user.id);
  if (!config) {
    await sendToChat(chatId, `❌ No budget configured. Use /setup first!`);
    return;
  }

  await sendToChat(chatId, '🎤 Processing voice message...');

  const fileUrl = await getFileUrl(fileId);
  if (!fileUrl) {
    await sendToChat(chatId, '❌ Could not download voice message.');
    return;
  }

  const audioRes = await fetch(fileUrl);
  const audioBuffer = await audioRes.arrayBuffer();
  const transcription = await transcribeVoice(audioBuffer);

  if (!transcription) {
    await sendToChat(chatId, '❌ Could not transcribe voice message.');
    return;
  }

  await sendToChat(chatId, `📝 Heard: "<i>${escapeHtml(transcription)}</i>"`);
  await handleUsageFromText(chatId, transcription, user, supabase);
}

// --- Helpers ---

async function getOrCreateUser(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  chatId: string,
  username?: string,
  displayName?: string
) {
  const { data: user } = await supabase
    .from('users')
    .select('id, setup_state')
    .eq('telegram_chat_id', chatId)
    .single();

  if (user) return user;

  if (username || displayName) {
    const { data: newUser } = await supabase
      .from('users')
      .insert({
        telegram_chat_id: chatId,
        telegram_username: username || '',
        display_name: displayName || '',
      })
      .select('id, setup_state')
      .single();
    return newUser;
  }

  return null;
}

async function getActiveConfig(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  userId: string
): Promise<BudgetConfig | null> {
  const { data } = await supabase
    .from('budget_configs')
    .select('*')
    .eq('user_id', userId)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  return data as BudgetConfig | null;
}
