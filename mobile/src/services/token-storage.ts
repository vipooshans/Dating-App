import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REFRESH_TOKEN_KEY = 'lovemap.refreshToken';

/**
 * Persists the refresh token in the OS keystore (iOS Keychain / Android Keystore-backed storage).
 * The short-lived access token is kept in memory only.
 *
 * Web preview has no secure storage, so the token lives in memory there and a page reload signs you out.
 */
let webMemory: string | null = null;

export const tokenStorage = {
  async getRefreshToken(): Promise<string | null> {
    if (Platform.OS === 'web') return webMemory;
    return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  },

  async setRefreshToken(token: string): Promise<void> {
    if (Platform.OS === 'web') {
      webMemory = token;
      return;
    }
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token, {
      // Readable by background refreshes after first unlock; never synced to other devices or backups.
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  },

  async clear(): Promise<void> {
    if (Platform.OS === 'web') {
      webMemory = null;
      return;
    }
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  },
};
