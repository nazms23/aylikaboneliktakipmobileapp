import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { subDays, parseISO, isAfter } from 'date-fns';
import type { SubscriptionWithPauses, SettingsMap } from '../db/types';
import { nextBillingDate, isActive, isOnTrial } from './stats';
import { formatAmount } from '../components/AmountText';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const TAG_PREFIX = 'sub:';
const TRIAL_TAG_PREFIX = 'trial:';

export async function ensurePermission(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Ödeme hatırlatıcıları',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  if (status === 'granted') return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.status === 'granted';
}

export async function scheduleForSubscription(
  sub: SubscriptionWithPauses,
  settings: SettingsMap,
): Promise<void> {
  await cancelForSubscription(sub.id);
  if (!settings.notifications_enabled) return;
  if (!isActive(sub)) return;

  const now = new Date();
  const amountStr = formatAmount(sub.amount, sub.currency, 0);

  // Deneme süresi bitişi: bittiğinden 1 gün önce
  if (isOnTrial(sub) && sub.trial_end_date) {
    const trialEnd = parseISO(sub.trial_end_date);
    const trialReminder = subDays(trialEnd, 1);
    if (isAfter(trialReminder, now)) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `${sub.name} — deneme süresi bitiyor`,
          body: `Yarın deneme süren bitiyor. ${amountStr} ödeme başlayabilir.`,
          data: { subscriptionId: sub.id, tag: `${TRIAL_TAG_PREFIX}${sub.id}` },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: trialReminder,
          channelId: Platform.OS === 'android' ? 'reminders' : undefined,
        },
      });
    }
  }

  const offsets = settings.reminder_offsets ?? [];
  if (offsets.length === 0) return;

  const next = nextBillingDate(sub);

  for (const offset of offsets) {
    const triggerDate = subDays(next, Math.max(0, offset));
    if (triggerDate.getTime() <= now.getTime() + 60_000) continue;

    const body = offset === 0
      ? `Bugün ${amountStr} ödeme.`
      : offset === 1
      ? `Yarın ${amountStr} ödeme.`
      : `${offset} gün sonra ${amountStr} ödeme.`;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: sub.name,
        body,
        data: { subscriptionId: sub.id, tag: `${TAG_PREFIX}${sub.id}` },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: Platform.OS === 'android' ? 'reminders' : undefined,
      },
    });
  }
}

export async function cancelForSubscription(subscriptionId: number): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    const tag = (n.content.data as any)?.tag;
    if (tag === `${TAG_PREFIX}${subscriptionId}` || tag === `${TRIAL_TAG_PREFIX}${subscriptionId}`) {
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
  }
}

export async function rescheduleAll(
  subs: SubscriptionWithPauses[],
  settings: SettingsMap,
): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.notifications_enabled) return;
  for (const s of subs) {
    await scheduleForSubscription(s, settings);
  }
}
