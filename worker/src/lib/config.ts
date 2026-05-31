import type { Env } from '../env';

export type AppEnvironment = 'local' | 'staging' | 'production';

export interface RuntimeConfig {
  environment: AppEnvironment;
  mockWeatherTraffic: boolean;
  allowedOrigins: string[];
  turnstileEnabled: boolean;
  turnstileSecretKey?: string;
  demoPremiumUpgrade: boolean;
}

const DEFAULT_ORIGINS: Record<AppEnvironment, string[]> = {
  local: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:8787'],
  staging: [],
  production: [],
};

export function parseEnvironment(env: Env): AppEnvironment {
  const v = env.ENVIRONMENT?.toLowerCase();
  if (v === 'local' || v === 'dev') return 'local';
  if (v === 'staging') return 'staging';
  return 'production';
}

export function loadRuntimeConfig(env: Env): RuntimeConfig {
  const environment = parseEnvironment(env);
  const allowedFromEnv = env.ALLOWED_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean) ?? [];

  return {
    environment,
    mockWeatherTraffic: env.MOCK_WEATHER_TRAFFIC !== 'false',
    allowedOrigins: allowedFromEnv.length ? allowedFromEnv : DEFAULT_ORIGINS[environment],
    turnstileEnabled: Boolean(env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY),
    turnstileSecretKey: env.TURNSTILE_SECRET_KEY,
    demoPremiumUpgrade: env.DEMO_PREMIUM_UPGRADE !== 'false' && environment !== 'production',
  };
}

export function isOriginAllowed(origin: string | undefined, config: RuntimeConfig): boolean {
  if (!origin) return config.environment === 'local';
  if (config.allowedOrigins.length === 0 && config.environment === 'production') {
    return false;
  }
  return config.allowedOrigins.includes(origin);
}
