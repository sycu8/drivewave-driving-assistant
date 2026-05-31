import { api } from '../api/client';

export type GeolocationStatus = 'idle' | 'loading' | 'success' | 'denied' | 'error' | 'unsupported';

export interface DetectedLocation {
  city: string;
  label: string;
  lat: number;
  lng: number;
  source: 'nominatim' | 'nearest_city';
}

export function isGeolocationSupported(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

export function requestCurrentPosition(timeoutMs = 12000): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!isGeolocationSupported()) {
      reject(Object.assign(new Error('Trình duyệt không hỗ trợ định vị.'), { code: 0 }));
      return;
    }

    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: timeoutMs,
      maximumAge: 60_000,
    });
  });
}

export async function resolveCityFromCoords(lat: number, lng: number): Promise<DetectedLocation> {
  const data = await api<DetectedLocation>(
    `/api/location/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
  );
  return data;
}

export function geolocationErrorMessage(err: unknown): string {
  const code = typeof err === 'object' && err !== null && 'code' in err ? Number((err as { code: number }).code) : -1;
  if (code === 1) return 'Bạn đã từ chối quyền định vị. Nhập thủ công hoặc bấm "Dùng vị trí hiện tại" để thử lại.';
  if (code === 2) return 'Không xác định được vị trí thiết bị. Kiểm tra GPS và thử lại.';
  if (code === 3) return 'Hết thời gian chờ định vị. Thử lại hoặc nhập thành phố thủ công.';
  return err instanceof Error ? err.message : 'Không lấy được vị trí.';
}

export async function detectUserCity(): Promise<DetectedLocation> {
  const pos = await requestCurrentPosition();
  return resolveCityFromCoords(pos.coords.latitude, pos.coords.longitude);
}
