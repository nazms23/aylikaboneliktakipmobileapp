import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, Button, Divider, useTheme, Portal, Dialog } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { format, parseISO } from 'date-fns';
import { tr as trLocale } from 'date-fns/locale';

import { useSubscriptions } from '@/src/store/subscriptions';
import { useSettings } from '@/src/store/settings';
import { SubscriptionForm } from '@/src/components/SubscriptionForm';
import { Logo } from '@/src/components/Logo';
import { formatAmount } from '@/src/components/AmountText';
import {
  isActive,
  isPaused,
  isOnTrial,
  monthsActive,
  totalPaidTry,
  nextBillingDate,
  trialDaysRemaining,
} from '@/src/lib/stats';
import {
  scheduleForSubscription,
  cancelForSubscription,
} from '@/src/lib/notifications';

const CYCLE_LABEL: Record<string, string> = {
  monthly: 'aylık',
  yearly: 'yıllık',
  weekly: 'haftalık',
};

interface BadgeProps {
  label: string;
  bg: string;
  fg: string;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
}

function Badge({ label, bg, fg, icon }: BadgeProps) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon && <MaterialCommunityIcons name={icon} size={12} color={fg} style={{ marginRight: 4 }} />}
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export default function SubscriptionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const numId = parseInt(id ?? '', 10);

  const sub = useSubscriptions((s) => s.items.find((x) => x.id === numId));
  const settings = useSettings((s) => s.settings);
  const update = useSubscriptions((s) => s.update);
  const remove = useSubscriptions((s) => s.remove);
  const cancel = useSubscriptions((s) => s.cancel);
  const reactivate = useSubscriptions((s) => s.reactivate);
  const pause = useSubscriptions((s) => s.pause);
  const resume = useSubscriptions((s) => s.resume);

  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!sub) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <Text>Abonelik bulunamadı.</Text>
      </View>
    );
  }

  if (editing) {
    return (
      <SubscriptionForm
        initial={sub}
        submitLabel="Güncelle"
        onSubmit={async (input) => {
          await update(sub.id, input);
          const updated = useSubscriptions.getState().getById(sub.id);
          if (updated) await scheduleForSubscription(updated, settings);
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  const active = isActive(sub);
  const paused = isPaused(sub);
  const cancelled = !!sub.end_date;
  const onTrial = isOnTrial(sub);
  const trialDays = trialDaysRemaining(sub);
  const months = Math.floor(monthsActive(sub));
  const total = totalPaidTry(sub, settings);
  const next = active ? nextBillingDate(sub) : null;

  const sortedHistory = [...(sub.priceHistory ?? [])].sort((a, b) =>
    b.effective_from.localeCompare(a.effective_from),
  );

  async function onDelete() {
    await cancelForSubscription(sub!.id);
    await remove(sub!.id);
    setConfirmDelete(false);
    router.back();
  }
  async function onCancelSub() {
    await cancel(sub!.id, format(new Date(), 'yyyy-MM-dd'));
    await cancelForSubscription(sub!.id);
  }
  async function onReactivate() {
    await reactivate(sub!.id);
    const fresh = useSubscriptions.getState().getById(sub!.id);
    if (fresh) await scheduleForSubscription(fresh, settings);
  }
  async function onPause() {
    await pause(sub!.id, format(new Date(), 'yyyy-MM-dd'));
    await cancelForSubscription(sub!.id);
  }
  async function onResume() {
    await resume(sub!.id, format(new Date(), 'yyyy-MM-dd'));
    const fresh = useSubscriptions.getState().getById(sub!.id);
    if (fresh) await scheduleForSubscription(fresh, settings);
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <View style={[styles.hero, { backgroundColor: theme.colors.primaryContainer }]}>
        <Logo iconSlug={sub.icon_slug} iconColor={sub.icon_color} customUri={sub.custom_logo_uri} name={sub.name} size={64} />
        <Text style={[styles.heroName, { color: theme.colors.onPrimaryContainer }]}>{sub.name}</Text>
        <Text style={[styles.heroAmount, { color: theme.colors.onPrimaryContainer }]}>
          {formatAmount(sub.amount, sub.currency, 0)}
        </Text>
        <Text style={[styles.heroCycle, { color: theme.colors.onPrimaryContainer }]}>
          {CYCLE_LABEL[sub.billing_cycle]}
        </Text>
        <View style={styles.heroBadges}>
          {onTrial && (
            <Badge
              icon="clock-outline"
              label={trialDays != null && trialDays >= 0 ? `Deneme · ${trialDays} gün` : 'Deneme bitti'}
              bg={theme.colors.tertiary}
              fg={theme.colors.onTertiary}
            />
          )}
          {paused && (
            <Badge
              icon="pause"
              label="Duraklatıldı"
              bg="rgba(255,255,255,0.15)"
              fg={theme.colors.onPrimaryContainer}
            />
          )}
          {cancelled && !paused && (
            <Badge
              icon="close-circle-outline"
              label="İptal edildi"
              bg={theme.colors.error}
              fg={theme.colors.onError}
            />
          )}
        </View>
      </View>

      <View style={styles.statsList}>
        <Row label="Aktif süre" value={`${months} ay`} />
        <Row label="Toplam ödenen" value={formatAmount(total, 'TRY', 0)} />
        {next && <Row label="Sonraki ödeme" value={format(next, 'd MMMM yyyy', { locale: trLocale })} />}
        <Row label="Başlangıç" value={format(parseISO(sub.start_date), 'd MMMM yyyy', { locale: trLocale })} />
        {sub.end_date && (
          <Row label="İptal tarihi" value={format(parseISO(sub.end_date), 'd MMMM yyyy', { locale: trLocale })} />
        )}
        {sub.is_trial && sub.trial_end_date && (
          <Row label="Deneme bitişi" value={format(parseISO(sub.trial_end_date), 'd MMMM yyyy', { locale: trLocale })} />
        )}
        {sub.account && <Row label="Hesap" value={sub.account} />}
        {sub.notes && <Row label="Not" value={sub.notes} />}
      </View>

      {sortedHistory.length > 1 && (
        <>
          <SectionHeader title="Fiyat değişim geçmişi" />
          <View style={styles.section}>
            {sortedHistory.map((h, idx) => {
              const prev = sortedHistory[idx + 1];
              const diff = prev ? h.amount - prev.amount : 0;
              const pct = prev && prev.amount !== 0 ? (diff / prev.amount) * 100 : 0;
              return (
                <View key={h.id} style={styles.historyRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyMedium" style={{ fontWeight: '500' }}>
                      {format(parseISO(h.effective_from), 'd MMMM yyyy', { locale: trLocale })}
                      {idx === 0 ? ' · geçerli' : ''}
                    </Text>
                    {prev && (
                      <Text variant="bodySmall" style={{ color: diff > 0 ? theme.colors.error : theme.colors.primary }}>
                        {h.currency !== prev.currency
                          ? 'Para birimi değişti'
                          : `${diff > 0 ? '+' : ''}${formatAmount(diff, h.currency)} (${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%)`}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.historyAmount, { color: theme.colors.onBackground }]}>
                    {formatAmount(h.amount, h.currency)}
                  </Text>
                </View>
              );
            })}
          </View>
        </>
      )}

      <View style={styles.actions}>
        <Button mode="contained" icon="pencil" onPress={() => setEditing(true)}>
          Düzenle
        </Button>
        {!cancelled && (
          paused ? (
            <Button mode="contained-tonal" icon="play" onPress={onResume}>Devam ettir</Button>
          ) : (
            <Button mode="contained-tonal" icon="pause" onPress={onPause}>Durakla</Button>
          )
        )}
        {cancelled ? (
          <Button mode="contained-tonal" icon="restart" onPress={onReactivate}>Tekrar aktifleştir</Button>
        ) : (
          <Button mode="contained-tonal" icon="cancel" onPress={onCancelSub}>İptal et</Button>
        )}
        <Button mode="text" textColor={theme.colors.error} icon="delete" onPress={() => setConfirmDelete(true)}>
          Kalıcı olarak sil
        </Button>
      </View>

      <Portal>
        <Dialog visible={confirmDelete} onDismiss={() => setConfirmDelete(false)}>
          <Dialog.Title>Abonelik silinsin mi?</Dialog.Title>
          <Dialog.Content>
            <Text>Bu işlem geri alınamaz. Tüm geçmişiyle birlikte silinecek.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDelete(false)}>Vazgeç</Button>
            <Button textColor={theme.colors.error} onPress={onDelete}>Sil</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: theme.colors.onBackground }]}>{value}</Text>
    </View>
  );
}

function SectionHeader({ title }: { title: string }) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionHeaderText, { color: theme.colors.onSurfaceVariant }]}>
        {title.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: {
    alignItems: 'center',
    paddingTop: 28,
    paddingBottom: 28,
    paddingHorizontal: 24,
    gap: 4,
  },
  heroName: {
    fontSize: 22,
    fontWeight: '700',
    marginTop: 16,
    textAlign: 'center',
  },
  heroAmount: {
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    marginTop: 8,
  },
  heroCycle: {
    fontSize: 14,
    opacity: 0.75,
    marginTop: -4,
  },
  heroBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginTop: 12,
  },
  statsList: {
    paddingHorizontal: 0,
    paddingVertical: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingVertical: 12,
    gap: 16,
  },
  rowLabel: { fontSize: 14, fontWeight: '500', flexShrink: 0 },
  rowValue: { fontSize: 15, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  sectionHeader: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 8,
  },
  sectionHeaderText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  section: { paddingBottom: 8 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    gap: 12,
  },
  historyAmount: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  actions: { padding: 24, gap: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
