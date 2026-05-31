import type { WeatherContext, TrafficContext } from '@drivewave/shared';
import type { Env } from '../env';

export interface WeatherProvider {
  readonly name: string;
  getWeather(env: Env, city: string): Promise<WeatherContext>;
  healthCheck?(): Promise<boolean>;
}

export interface TrafficProvider {
  readonly name: string;
  getTraffic(env: Env, city: string, routeLabel?: string | null): Promise<TrafficContext>;
  healthCheck?(): Promise<boolean>;
}

export { getWeatherContext, getTrafficContext } from '../services/context-provider';
