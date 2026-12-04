import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = 4000;

/**
 * Resolves the backend base URL.
 *
 * 1. `EXPO_PUBLIC_API_URL` (set in mobile/.env) always wins — use it for staging/production
 *    and whenever auto-detection guesses wrong.
 * 2. In development, reuse the LAN IP that Metro is served from, so a physical phone on the
 *    same Wi-Fi reaches the backend running on your computer.
 * 3. Fallback: Android emulator alias for the host machine, or localhost for iOS simulator/web.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, '');

  const hostUri = Constants.expoConfig?.hostUri; // e.g. "192.168.1.20:8081"
  const host = hostUri?.split(':')[0];
  if (host && host !== 'localhost' && host !== '127.0.0.1') {
    return `http://${host}:${API_PORT}/api`;
  }

  if (Platform.OS === 'android') return `http://10.0.2.2:${API_PORT}/api`;
  return `http://localhost:${API_PORT}/api`;
}

export const Config = {
  appName: 'LoveMap',
  tagline: 'Find Your Connection. Discover Your World.',
  apiUrl: resolveApiUrl(),
  requestTimeoutMs: 10_000,
} as const;
