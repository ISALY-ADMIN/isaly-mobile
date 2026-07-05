import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
  }),
});

/**
 * Demande la permission, récupère le token Expo Push et l'enregistre
 * dans push_subscriptions. Retourne le token ou null si refusé/indisponible.
 */
export async function registerForPushNotifications(userId: string): Promise<string | null> {
  if (!Device.isDevice) return null;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;
  if (existing !== 'granted') {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  if (status !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'ISALY',
      importance: Notifications.AndroidImportance.MAX,
      lightColor: '#10B981',
    });
  }

  const projectId: string | undefined =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined
  );

  await supabase.from('push_subscriptions').delete().eq('user_id', userId);
  await supabase.from('push_subscriptions').insert({
    user_id: userId,
    subscription: { type: 'expo', token },
  });

  return token;
}

/** Supprime l'abonnement push de l'utilisateur. */
export async function unregisterPushNotifications(userId: string): Promise<void> {
  await supabase.from('push_subscriptions').delete().eq('user_id', userId);
}

/** Indique si l'utilisateur a un abonnement push actif. */
export async function hasPushSubscription(userId: string): Promise<boolean> {
  const { count } = await supabase
    .from('push_subscriptions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);
  return (count ?? 0) > 0;
}
