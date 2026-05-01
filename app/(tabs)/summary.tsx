import React, { useMemo } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, useTheme, Switch, Divider } from 'react-native-paper';

import { useSubscriptions } from '@/src/store/subscriptions';
import { useSettings } from '@/src/store/settings';
import { summarize, monthlyEquivalentTry, isActive } from '@/src/lib/stats';
import { formatAmount } from '@/src/components/AmountText';
import { CATEGORY_LABELS } from '@/src/db/types';
import { getCatalogItem } from '@/src/lib/catalog';
import type { CatalogCategory } from '@/src/db/types';

export default function SummaryScreen() {
  const theme = useTheme();
  const items = useSubscriptions((s) => s.items);
  const settings = useSettings((s) => s.settings);
  const setSetting = useSettings((s) => s.set);

  const totals = useMemo(() => summarize(items, settings), [items, settings]);

  const byCategory = useMemo(() => {
    const map = new Map<CatalogCategory | 'other', number>();
    for (const s of items) {
      if (!isActive(s)) continue;
      const cat: CatalogCategory | 'other' = (s.catalog_id && getCatalogItem(s.catalog_id)?.category) || 'other';
      map.set(cat, (map.get(cat) ?? 0) + monthlyEquivalentTry(s, settings));
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [items, settings]);

  const maxCat = byCategory[0]?.[1] ?? 1;
  const overBudget = settings.monthly_budget_try > 0 && totals.monthlyInclYearly > settings.monthly_budget_try;

  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      {/* HERO — bu yıl */}
      <View style={[styles.hero, { backgroundColor: theme.colors.primaryContainer }]}>
        <Text style={[styles.heroLabel, { color: theme.colors.onPrimaryContainer }]}>
          BU YIL ÖDENEN
        </Text>
        <Text style={[styles.heroAmount, { color: theme.colors.onPrimaryContainer }]}>
          {formatAmount(totals.thisYearPaid, 'TRY', 0)}
        </Text>
        <Text style={[styles.heroSub, { color: theme.colors.onPrimaryContainer }]}>
          Toplam ömür: {formatAmount(totals.totalPaid, 'TRY', 0)}
        </Text>
      </View>

      {/* AYLIK İKİ METRİK */}
      <View style={styles.metricsRow}>
        <View style={styles.metric}>
          <Text style={[styles.metricLabel, { color: theme.colors.onSurfaceVariant }]}>
            AYLIK · YILLIKLAR HARİÇ
          </Text>
          <Text style={[styles.metricValue, { color: theme.colors.onBackground }]}>
            {formatAmount(totals.monthlyExclYearly, 'TRY', 0)}
          </Text>
        </View>
        <View style={[styles.metricDivider, { backgroundColor: theme.colors.outlineVariant }]} />
        <View style={styles.metric}>
          <Text style={[styles.metricLabel, { color: theme.colors.onSurfaceVariant }]}>
            AYLIK · DAHİL
          </Text>
          <Text style={[styles.metricValue, { color: theme.colors.onBackground }]}>
            {formatAmount(totals.monthlyInclYearly, 'TRY', 0)}
          </Text>
        </View>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metric}>
          <Text style={[styles.metricLabel, { color: theme.colors.onSurfaceVariant }]}>
            YILLIK TAHMİN
          </Text>
          <Text style={[styles.metricValue, { color: theme.colors.onBackground }]}>
            {formatAmount(totals.yearly, 'TRY', 0)}
          </Text>
        </View>
        <View style={[styles.metricDivider, { backgroundColor: theme.colors.outlineVariant }]} />
        <View style={styles.metric}>
          <Text style={[styles.metricLabel, { color: theme.colors.onSurfaceVariant }]}>
            AKTİF / DURAKLATILMIŞ
          </Text>
          <Text style={[styles.metricValue, { color: theme.colors.onBackground }]}>
            {totals.activeCount} / {totals.pausedCount}
          </Text>
        </View>
      </View>

      <Divider style={{ backgroundColor: theme.colors.outlineVariant, marginVertical: 8 }} />

      {/* BÜTÇE */}
      {settings.monthly_budget_try > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
            AYLIK BÜTÇE
          </Text>
          <View style={styles.budgetRow}>
            <Text style={[styles.budgetCurrent, { color: overBudget ? theme.colors.error : theme.colors.onBackground }]}>
              {formatAmount(totals.monthlyInclYearly, 'TRY', 0)}
            </Text>
            <Text style={[styles.budgetLimit, { color: theme.colors.onSurfaceVariant }]}>
              / {formatAmount(settings.monthly_budget_try, 'TRY', 0)}
            </Text>
          </View>
          <View style={[styles.budgetTrack, { backgroundColor: theme.colors.surfaceVariant }]}>
            <View
              style={{
                width: `${Math.min(100, (totals.monthlyInclYearly / settings.monthly_budget_try) * 100)}%`,
                height: '100%',
                backgroundColor: overBudget ? theme.colors.error : theme.colors.primary,
                borderRadius: 4,
              }}
            />
          </View>
          {overBudget && (
            <Text style={[styles.budgetWarn, { color: theme.colors.error }]}>
              Bütçen {formatAmount(totals.monthlyInclYearly - settings.monthly_budget_try, 'TRY', 0)} aşıldı
            </Text>
          )}
        </View>
      )}

      {/* KATEGORİ DAĞILIMI */}
      {byCategory.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
            KATEGORİ DAĞILIMI · AYLIK
          </Text>
          {byCategory.map(([cat, value]) => (
            <View key={cat} style={styles.barRow}>
              <View style={styles.barHeader}>
                <Text variant="bodyMedium" numberOfLines={1} style={{ flex: 1, fontWeight: '500' }}>
                  {CATEGORY_LABELS[cat as CatalogCategory] ?? 'Diğer'}
                </Text>
                <Text style={[styles.barValue, { color: theme.colors.onBackground }]}>
                  {formatAmount(value, 'TRY', 0)}
                </Text>
              </View>
              <View style={[styles.barTrack, { backgroundColor: theme.colors.surfaceVariant }]}>
                <View
                  style={{
                    width: `${Math.max(2, (value / maxCat) * 100)}%`,
                    height: '100%',
                    backgroundColor: theme.colors.primary,
                    borderRadius: 4,
                  }}
                />
              </View>
            </View>
          ))}
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyLarge" style={{ fontWeight: '500' }}>
              Yıllıkları aylığa dahil et
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 2 }}>
              Ana ekrandaki "bu ay" toplamını değiştirir.
            </Text>
          </View>
          <Switch
            value={settings.include_yearly_in_monthly}
            onValueChange={(v) => setSetting('include_yearly_in_monthly', v)}
          />
        </View>
      </View>

      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 16, paddingHorizontal: 24 }}>
        Yabancı para tutarları Ayarlar'daki kur ile TRY'ye çevrilir.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
    gap: 4,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    opacity: 0.7,
  },
  heroAmount: {
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  heroSub: {
    fontSize: 13,
    opacity: 0.75,
    marginTop: 4,
  },
  metricsRow: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingVertical: 16,
    alignItems: 'center',
  },
  metric: { flex: 1, gap: 4 },
  metricLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metricDivider: { width: 1, alignSelf: 'stretch', marginHorizontal: 16 },
  section: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  budgetRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  budgetCurrent: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  budgetLimit: { fontSize: 16, fontWeight: '500' },
  budgetTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  budgetWarn: { fontSize: 13, fontWeight: '500' },
  barRow: { gap: 6, marginBottom: 4 },
  barHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barValue: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  barTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
});
