import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';
import { Logo } from './Logo';
import { formatAmount } from './AmountText';
import { isActive, isPaused, isOnTrial, nextBillingDate, trialDaysRemaining } from '../lib/stats';
import type { SubscriptionWithPauses } from '../db/types';

interface Props {
  sub: SubscriptionWithPauses;
  onPress?: () => void;
  onLongPress?: () => void;
}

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
      {icon && <MaterialCommunityIcons name={icon} size={10} color={fg} style={{ marginRight: 4 }} />}
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function SubscriptionCard({ sub, onPress, onLongPress }: Props) {
  const theme = useTheme();
  const active = isActive(sub);
  const paused = isPaused(sub);
  const cancelled = !!sub.end_date;
  const onTrial = isOnTrial(sub);
  const trialDays = trialDaysRemaining(sub);
  const next = active ? nextBillingDate(sub) : null;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      android_ripple={{ color: theme.colors.surfaceVariant }}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: theme.colors.surfaceVariant },
        !active && { opacity: 0.55 },
      ]}
    >
      <Logo
        iconSlug={sub.icon_slug}
        iconColor={sub.icon_color}
        customUri={sub.custom_logo_uri}
        name={sub.name}
        size={44}
      />
      <View style={styles.body}>
        <Text variant="titleMedium" numberOfLines={1} style={styles.name}>
          {sub.name}
        </Text>
        <View style={styles.metaRow}>
          <Text
            variant="bodySmall"
            numberOfLines={1}
            style={{ color: theme.colors.onSurfaceVariant, flexShrink: 1 }}
          >
            {next ? format(next, 'd MMMM', { locale: tr }) : sub.account ?? '—'}
          </Text>
          {onTrial && (
            <Badge
              icon="clock-outline"
              label={trialDays != null && trialDays >= 0 ? `Deneme · ${trialDays}g` : 'Deneme bitti'}
              bg={theme.colors.tertiaryContainer}
              fg={theme.colors.onTertiaryContainer}
            />
          )}
          {paused && (
            <Badge
              icon="pause"
              label="Duraklatıldı"
              bg={theme.colors.surfaceVariant}
              fg={theme.colors.onSurfaceVariant}
            />
          )}
          {cancelled && !paused && (
            <Badge
              icon="close-circle-outline"
              label="İptal"
              bg={theme.colors.errorContainer}
              fg={theme.colors.onErrorContainer}
            />
          )}
        </View>
      </View>
      <View style={styles.amountWrap}>
        <Text variant="titleLarge" style={styles.amount}>
          {formatAmount(sub.amount, sub.currency, 0)}
        </Text>
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {CYCLE_LABEL[sub.billing_cycle]}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    gap: 14,
  },
  body: { flex: 1, gap: 2, minWidth: 0 },
  name: { fontWeight: '600' },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  amountWrap: { alignItems: 'flex-end' },
  amount: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 13,
  },
});
