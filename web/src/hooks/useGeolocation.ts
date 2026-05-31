import { useCallback, useEffect, useRef, useState } from 'react';
import {
  detectUserCity,
  geolocationErrorMessage,
  isGeolocationSupported,
  type GeolocationStatus,
} from '../lib/geolocation';

interface UseGeolocationOptions {
  initialCity?: string;
  /** Tự động hỏi quyền định vị khi vào trang */
  auto?: boolean;
  onCityDetected?: (city: string) => void;
}

export function useGeolocation(options: UseGeolocationOptions = {}) {
  const [city, setCity] = useState(options.initialCity ?? '');
  const [status, setStatus] = useState<GeolocationStatus>('idle');
  const [message, setMessage] = useState('');
  const [label, setLabel] = useState('');
  const autoStarted = useRef(false);

  const detect = useCallback(async () => {
    if (!isGeolocationSupported()) {
      setStatus('unsupported');
      setMessage('Trình duyệt không hỗ trợ định vị GPS.');
      return false;
    }

    setStatus('loading');
    setMessage('Đang xác định vị trí của bạn...');

    try {
      const result = await detectUserCity();
      setCity(result.city);
      setLabel(result.label);
      setStatus('success');
      setMessage(`Đã cập nhật: ${result.city}`);
      options.onCityDetected?.(result.city);
      return true;
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? Number((err as { code: number }).code) : -1;
      if (code === 1) setStatus('denied');
      else setStatus('error');
      setMessage(geolocationErrorMessage(err));
      return false;
    }
  }, [options.onCityDetected]);

  useEffect(() => {
    setCity((prev) => (options.initialCity && !prev ? options.initialCity : prev));
  }, [options.initialCity]);

  useEffect(() => {
    if (!options.auto || autoStarted.current) return;
    autoStarted.current = true;
    void detect();
  }, [options.auto, detect]);

  return {
    city,
    setCity,
    status,
    message,
    label,
    detect,
    supported: isGeolocationSupported(),
  };
}
