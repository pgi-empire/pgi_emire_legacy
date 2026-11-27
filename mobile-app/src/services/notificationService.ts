import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { api } from './api';

// Configure foreground notification behavior
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
} catch (e) {
  // Graceful fallback for environments where push handlers aren't supported
}

export const notificationService = {
  /**
   * Request push notification permissions and register token with backend
   */
  async registerForPushNotificationsAsync(): Promise<string | null> {
    if (Platform.OS === 'web') {
      return null;
    }

    try {
      // 1. Check existing permission
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      // 2. Ask user for permission if not already determined
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.log('Push notification permission not granted.');
        return null;
      }

      // 3. Android specific notification channel setup
      if (Platform.OS === 'android') {
        try {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'PGI Placement Alerts',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#006c49',
          });
        } catch (channelErr) {
          console.warn('Notification channel setup notice:', channelErr);
        }
      }

      // 4. Retrieve Expo push token using EAS project ID
      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        Constants?.easConfig?.projectId ??
        '1611d183-1de7-423e-8751-c04d167e843a';

      const tokenResponse = await Notifications.getExpoPushTokenAsync({
        projectId,
      });

      const pushToken = tokenResponse.data;

      // 5. Register token with backend server
      if (pushToken) {
        try {
          await api.post('/api/notifications/register-token', {
            push_token: pushToken,
          });
          console.log('Push token successfully registered with server:', pushToken);
        } catch (serverErr) {
          console.warn('Server push token registration notice:', serverErr);
        }
      }

      return pushToken;
    } catch (err) {
      console.warn('Notification registration notice:', err);
      return null;
    }
  },

  /**
   * Schedule a local notification (e.g., when shortlisted or test completed)
   */
  async scheduleLocalNotification(title: string, body: string, data?: Record<string, any>) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: data || {},
          sound: true,
        },
        trigger: null, // Send immediately
      });
    } catch (err) {
      console.warn('Could not schedule local notification:', err);
    }
  },
};
