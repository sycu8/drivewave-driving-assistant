import { describe, expect, it } from 'vitest';
import { handleVoiceCommand } from '../src/ai/adapter';

const env = {} as never;

describe('handleVoiceCommand', () => {
  it('maps skip command', async () => {
    const result = await handleVoiceCommand(env, 'skip', { mood: 'calm' });
    expect(result.action).toBe('skip');
  });

  it('maps Vietnamese save command', async () => {
    const result = await handleVoiceCommand(env, 'lưu lại', { mood: 'calm' });
    expect(result.action).toBe('save');
  });

  it('maps end session', async () => {
    const result = await handleVoiceCommand(env, 'kết thúc', { mood: 'calm' });
    expect(result.action).toBe('end_session');
  });
});
