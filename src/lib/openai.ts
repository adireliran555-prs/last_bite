const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

const USAGE_PARSE_SYSTEM_PROMPT = `You are a helper that parses natural language into a food budget usage entry.
The user is tracking their employee food benefit (Cibus, 10bis, or other).

Rules:
- Extract the amount spent (in NIS/shekels)
- Extract a short description of what/where they ate
- If no amount is explicitly stated, return null for amount
- If no description is given, return a generic one like "Food purchase"
- Return JSON only

Response format (JSON only):
{
  "amount": 45,
  "description": "Lunch at Aroma"
}`;

export async function parseUsageText(text: string): Promise<{
  amount: number | null;
  description: string;
} | null> {
  if (!OPENAI_API_KEY) return null;

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: USAGE_PARSE_SYSTEM_PROMPT },
          { role: 'user', content: text },
        ],
        temperature: 0.1,
        max_tokens: 150,
      }),
    });

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    return JSON.parse(jsonMatch[0]);
  } catch {
    return null;
  }
}

export async function transcribeVoice(audioBuffer: ArrayBuffer): Promise<string | null> {
  if (!OPENAI_API_KEY) return null;

  try {
    const formData = new FormData();
    formData.append(
      'file',
      new Blob([audioBuffer], { type: 'audio/ogg' }),
      'voice.ogg'
    );
    formData.append('model', 'whisper-1');

    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}` },
      body: formData,
    });

    const data = await res.json();
    return data.text || null;
  } catch {
    return null;
  }
}
