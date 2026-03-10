const BOT_TOKEN = process.env.TELEGRAM_CHAT_BOT_FAMILY;

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export { escapeHtml };

export type InlineKeyboard = Array<Array<{ text: string; callback_data: string }>>;

export async function sendToChat(
  chatId: string,
  text: string,
  inlineKeyboard?: InlineKeyboard
): Promise<boolean> {
  if (!BOT_TOKEN) return false;
  try {
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    };
    if (inlineKeyboard) {
      payload.reply_markup = { inline_keyboard: inlineKeyboard };
    }
    const res = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) console.error('Telegram sendToChat error:', await res.text());
    return res.ok;
  } catch (error) {
    console.error('sendToChat error:', error);
    return false;
  }
}

export async function editMessage(
  chatId: string,
  messageId: number,
  text: string,
  inlineKeyboard?: InlineKeyboard
): Promise<boolean> {
  if (!BOT_TOKEN) return false;
  try {
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: 'HTML',
    };
    if (inlineKeyboard) {
      payload.reply_markup = { inline_keyboard: inlineKeyboard };
    }
    const res = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function answerCallbackQuery(
  callbackQueryId: string,
  text?: string
): Promise<boolean> {
  if (!BOT_TOKEN) return false;
  try {
    const payload: Record<string, unknown> = {
      callback_query_id: callbackQueryId,
    };
    if (text) payload.text = text;
    const res = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function getFileUrl(fileId: string): Promise<string | null> {
  if (!BOT_TOKEN) return null;
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${fileId}`
    );
    const data = await res.json();
    if (!data.ok || !data.result.file_path) return null;
    return `https://api.telegram.org/file/bot${BOT_TOKEN}/${data.result.file_path}`;
  } catch {
    return null;
  }
}
