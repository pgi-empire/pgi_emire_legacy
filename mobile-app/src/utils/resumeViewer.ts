import { Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { API_BASE } from '../services/api';

/**
 * Resolves a relative or absolute resume URL and opens it in the system viewer/browser.
 */
export async function openResumeUrl(rawUrl: string): Promise<void> {
  let url = rawUrl.trim();
  if (url.startsWith('/')) {
    url = `${API_BASE}${url}`;
  }

  try {
    await Linking.openURL(url);
  } catch {
    await WebBrowser.openBrowserAsync(url);
  }
}
