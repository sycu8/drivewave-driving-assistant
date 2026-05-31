export interface ReverseGeocodeResult {
  city: string;
  label: string;
  source: 'nominatim' | 'nearest_city';
  lat: number;
  lng: number;
}

const VN_CITIES: { name: string; lat: number; lng: number }[] = [
  { name: 'TP.HCM', lat: 10.8231, lng: 106.6297 },
  { name: 'Hà Nội', lat: 21.0285, lng: 105.8542 },
  { name: 'Đà Nẵng', lat: 16.0544, lng: 108.2022 },
  { name: 'Cần Thơ', lat: 10.0452, lng: 105.7469 },
  { name: 'Hải Phòng', lat: 20.8449, lng: 106.6881 },
  { name: 'Nha Trang', lat: 12.2388, lng: 109.1967 },
  { name: 'Huế', lat: 16.4637, lng: 107.5909 },
  { name: 'Biên Hòa', lat: 10.9447, lng: 106.8243 },
  { name: 'Vũng Tàu', lat: 10.4113, lng: 107.1365 },
  { name: 'Quy Nhon', lat: 13.7829, lng: 109.2197 },
];

const CITY_ALIASES: Record<string, string> = {
  'ho chi minh city': 'TP.HCM',
  'ho chi minh': 'TP.HCM',
  'thanh pho ho chi minh': 'TP.HCM',
  'tp ho chi minh': 'TP.HCM',
  'tp. ho chi minh': 'TP.HCM',
  'hanoi': 'Hà Nội',
  'ha noi': 'Hà Nội',
  'thanh pho ha noi': 'Hà Nội',
  'da nang': 'Đà Nẵng',
  'can tho': 'Cần Thơ',
  'hai phong': 'Hải Phòng',
  'nha trang': 'Nha Trang',
  'hue': 'Huế',
  'bien hoa': 'Biên Hòa',
  'vung tau': 'Vũng Tàu',
  'quy nhon': 'Quy Nhon',
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function normalizeCityName(raw: string): string {
  const key = raw.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  if (CITY_ALIASES[key]) return CITY_ALIASES[key];
  const match = VN_CITIES.find((c) => c.name.toLowerCase() === raw.trim().toLowerCase());
  return match?.name ?? raw.trim();
}

function nearestVnCity(lat: number, lng: number): { city: string; label: string } {
  let best = VN_CITIES[0];
  let bestDist = Infinity;
  for (const c of VN_CITIES) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return {
    city: best.name,
    label: bestDist <= 120 ? best.name : `${best.name} (gần nhất)`,
  };
}

function pickCityFromNominatim(data: Record<string, unknown>): string | null {
  const address = data.address as Record<string, string> | undefined;
  if (!address) return null;

  const candidates = [
    address.city,
    address.town,
    address.municipality,
    address.county,
    address.state,
    address.province,
  ].filter(Boolean);

  for (const c of candidates) {
    const normalized = normalizeCityName(c);
    if (VN_CITIES.some((v) => v.name === normalized)) return normalized;
  }

  for (const c of candidates) {
    const key = c.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    if (CITY_ALIASES[key]) return CITY_ALIASES[key];
  }

  return candidates[0] ? normalizeCityName(candidates[0]) : null;
}

export async function reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new Error('Invalid coordinates');
  }

  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('lat', String(lat));
    url.searchParams.set('lon', String(lng));
    url.searchParams.set('format', 'json');
    url.searchParams.set('accept-language', 'vi');
    url.searchParams.set('zoom', '10');

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'DriveWave/1.0 (https://drivewave.sycu-lee.workers.dev)' },
    });

    if (res.ok) {
      const data = (await res.json()) as Record<string, unknown>;
      const city = pickCityFromNominatim(data);
      if (city) {
        const display = typeof data.display_name === 'string' ? data.display_name : city;
        return { city, label: display, source: 'nominatim', lat, lng };
      }
    }
  } catch (err) {
    console.log(JSON.stringify({ level: 'warn', component: 'location', event: 'nominatim_failed', err: String(err) }));
  }

  const nearest = nearestVnCity(lat, lng);
  return { city: nearest.city, label: nearest.label, source: 'nearest_city', lat, lng };
}
