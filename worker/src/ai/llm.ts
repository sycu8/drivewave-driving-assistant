import type { Env } from '../env';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

const DEFAULT_CHAT_MODEL = '@cf/meta/llama-3.1-8b-instruct';
const DEFAULT_SUMMARY_MODEL = '@cf/facebook/bart-large-cnn';

/** Workers AI first, then AI Gateway (if configured). */
export async function runChat(
  env: Env,
  messages: ChatMessage[],
  options?: { model?: string; maxTokens?: number; timeoutMs?: number }
): Promise<string | null> {
  const model = options?.model ?? DEFAULT_CHAT_MODEL;
  const maxTokens = options?.maxTokens ?? 256;

  const viaBinding = await runWorkersAiChat(env, model, messages, maxTokens);
  if (viaBinding) return viaBinding;

  const viaGateway = await runAiGatewayChat(env, model, messages, maxTokens, options?.timeoutMs);
  if (viaGateway) return viaGateway;

  return null;
}

export async function runSummarize(env: Env, inputText: string, _timeoutMs?: number): Promise<string | null> {
  const text = inputText.trim().slice(0, 1500);
  if (!text) return null;

  if (env.AI) {
    try {
      const out = await env.AI.run(DEFAULT_SUMMARY_MODEL, { input_text: text });
      if (out && typeof out === 'object' && 'summary' in out) {
        return String((out as { summary: string }).summary).trim();
      }
    } catch (e) {
      console.warn('Workers AI summarize failed', e);
    }
  }

  const prompt: ChatMessage[] = [
    {
      role: 'system',
      content: 'Tóm tắt văn bản tiếng Việt trong 2-3 câu ngắn gọn, dễ nghe khi lái xe.',
    },
    { role: 'user', content: text },
  ];
  return runChat(env, prompt, { maxTokens: 180 });
}

async function runWorkersAiChat(
  env: Env,
  model: string,
  messages: ChatMessage[],
  maxTokens: number
): Promise<string | null> {
  if (!env.AI) return null;
  try {
    const out = await env.AI.run(model, { messages, max_tokens: maxTokens });
    if (out && typeof out === 'object' && 'response' in out) {
      return String((out as { response: string }).response).trim();
    }
  } catch (e) {
    console.warn('Workers AI chat failed', model, e);
  }
  return null;
}

async function runAiGatewayChat(
  env: Env,
  model: string,
  messages: ChatMessage[],
  maxTokens: number,
  timeoutMs?: number
): Promise<string | null> {
  const accountId = env.CF_ACCOUNT_ID;
  const gatewayId = env.AI_GATEWAY_ID;
  const token = env.AI_GATEWAY_TOKEN ?? env.CF_API_TOKEN;
  if (!accountId || !gatewayId || !token) return null;

  const modelPath = model.startsWith('@cf/') ? model : `@cf/meta/${model}`;
  const url = `https://gateway.ai.cloudflare.com/v1/${accountId}/${gatewayId}/workers-ai/${modelPath}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messages, max_tokens: maxTokens }),
      signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined,
    });
    if (!res.ok) {
      console.warn('AI Gateway error', res.status, await res.text());
      return null;
    }
    const data = (await res.json()) as { response?: string; result?: { response?: string } };
    return (data.response ?? data.result?.response ?? '').trim() || null;
  } catch (e) {
    console.warn('AI Gateway fetch failed', e);
    return null;
  }
}
