import type { TrafficContext, WeatherContext } from '@drivewave/shared';
import type { Env } from '../env';

const MOCK_PROVIDER = 'DriveWave Mock Provider (not real data)';

export async function getWeatherContext(
  env: Env,
  city: string
): Promise<WeatherContext> {
  const cacheKey = `weather:${city.toLowerCase()}`;
  const cached = await env.CONFIG_KV.get(cacheKey, 'json') as WeatherContext | null;
  if (cached) return cached;

  const isMock = env.MOCK_WEATHER_TRAFFIC !== 'false';
  const context: WeatherContext = {
    provider: isMock ? MOCK_PROVIDER : 'TODO_REAL_WEATHER_API',
    isMock,
    city,
    summary: isMock
      ? `[Mẫu] ${city}: trời có mây, nhiệt độ khoảng 31–33°C. Dữ liệu thời tiết thật chưa được kết nối.`
      : `Weather for ${city}`,
    temperatureC: isMock ? 32 : null,
    updatedAt: new Date().toISOString(),
  };
  await env.CONFIG_KV.put(cacheKey, JSON.stringify(context), { expirationTtl: 900 });
  return context;
}

export async function getTrafficContext(
  env: Env,
  city: string,
  routeLabel?: string | null
): Promise<TrafficContext> {
  const cacheKey = `traffic:${city.toLowerCase()}:${(routeLabel ?? 'default').toLowerCase()}`;
  const cached = await env.CONFIG_KV.get(cacheKey, 'json') as TrafficContext | null;
  if (cached) return cached;

  const isMock = env.MOCK_WEATHER_TRAFFIC !== 'false';
  const context: TrafficContext = {
    provider: isMock ? MOCK_PROVIDER : 'TODO_REAL_TRAFFIC_API',
    isMock,
    city,
    routeLabel: routeLabel ?? null,
    summary: isMock
      ? `[Mẫu] Giao thông tại ${city}${routeLabel ? ` (${routeLabel})` : ''}: lưu lượng trung bình, một số điểm đông nhẹ. Chưa kết nối API giao thông thật.`
      : `Traffic for ${city}`,
    congestionLevel: 'medium',
    updatedAt: new Date().toISOString(),
  };
  await env.CONFIG_KV.put(cacheKey, JSON.stringify(context), { expirationTtl: 600 });
  return context;
}
