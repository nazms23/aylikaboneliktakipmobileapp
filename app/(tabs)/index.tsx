import React, { useMemo, useState, useCallback } from 'react';
import { View, SectionList, FlatList, StyleSheet, RefreshControl, Alert, Pressable } from 'react-native';
import { Text, FAB, Chip, IconButton, Menu, Divider, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { format } from 'date-fns';
import { tr as trLocale } from 'date-fns/locale';

import { useSubscriptions } from '@/src/store/subscriptions';
import { useSettings } from '@/src/store/settings';
import { SubscriptionCard } from '@/src/components/SubscriptionCard';
import {
  summarize,
  upcomingInDays,
  isActive,
  isPaused,
  monthlyEquivalentTry,
  nextBillingDate,
} from '@/src/lib/stats';
import { formatAmount } from '@/src/components/AmountText';
import {
  scheduleForSubscription,
  cancelForSubscription,
} from '@/src/lib/notifications';
import { CATEGORY_LABELS } from '@/src/db/types';
import type { CatalogCategory, SubscriptionWithPauses } from '@/src/db/types';
import { getCatalogItem } from '@/src/lib/catalog';

type Filter = 'all' | 'active' | 'paused' | 'cancelled';
type Sort = 'next' | 'name' | 'amount' | 'monthly' | 'category';

const FILTER_LABELS: Record<Filter, string> = {
  all: 'Tümü',
  active: 'Aktif',
  paused: 'Duraklatılmış',
  cancelled: 'İptal',
};

const SORT_LABELS: Record<Sort, string> = {
  next: 'Sonraki ödeme',
  name: 'Ad',
  amount: 'Tutar',
  monthly: 'Aylık eşdeğer',
  category: 'Kategori',
};

function getCategoryFor(s: SubscriptionWithPauses): CatalogCategory | 'other' {
  if (!s.catalog_id) return 'other';
  return getCatalogItem(s.catalog_id)?.category ?? 'other';
}

export default function HomeScreen() {
  const router = useRouter();
  const theme = useTheme();
  const items = useSubscriptions((s) => s.items);
  const refresh = useSubscriptions((s) => s.refresh);
  const cancel = useSubscriptions((s) => s.cancel);
  const reactivate = useSubscriptions((s) => s.reactivate);
  const pause = useSubscriptions((s) => s.pause);
  const resume = useSubscriptions((s) => s.resume);
  const settings = useSettings((s) => s.settings);

  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('next');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set());

  const totals = useMemo(() => summarize(items, settings), [items, settings]);
  const upcoming = useMemo(() => upcomingInDays(items, settings, 7), [items, settings]);
  const monthly = settings.include_yearly_in_monthly
    ? totals.monthlyInclYearly
    : totals.monthlyExclYearly;

  const filtered = useMemo(() => {
    let list = [...items];
    if (filter === 'active') list = list.filter((s) => isActive(s));
    else if (filter === 'paused') list = list.filter((s) => isPaused(s));
    else if (filter === 'cancelled') list = list.filter((s) => !!s.end_date);
    return list;
  }, [items, filter]);

  const flatSorted = useMemo(() => {
    if (sort === 'category') return [];
    const list = [...filtered];
    list.sort((a, b) => {
      switch (sort) {
        case 'name': return a.name.localeCompare(b.name, 'tr');
        case 'amount': return b.amount - a.amount;
        case 'monthly':
          return monthlyEquivalentTry(b, settings) - monthlyEquivalentTry(a, settings);
        case 'next': {
          const aActive = isActive(a);
          const bActive = isActive(b);
          if (aActive && !bActive) return -1;
          if (!aActive && bActive) return 1;
          if (!aActive && !bActive) return a.name.localeCompare(b.name, 'tr');
          return nextBillingDate(a).getTime() - nextBillingDate(b).getTime();
        }
      }
      return 0;
    });
    return list;
  }, [filtered, sort, settings]);

  const sections = useMemo(() => {
    if (sort !== 'category') return [];
    const grouped = new Map<CatalogCategory | 'other', SubscriptionWithPauses[]>();
    for (const s of filtered) {
      const cat = getCategoryFor(s);
      const arr = grouped.get(cat) ?? [];
      arr.push(s);
      grouped.set(cat, arr);
    }
    return [...grouped.entries()]
      .map(([cat, subs]) => ({
        key: cat,
        title: CATEGORY_LABELS[cat as CatalogCategory] ?? 'Diğer',
        total: subs.reduce((sum, s) => sum + monthlyEquivalentTry(s, settings), 0),
        count: subs.length,
        data: collapsedCats.has(cat) ? [] : subs.sort((a, b) => a.name.localeCompare(b.name, 'tr')),
        rawCount: subs.length,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filtered, sort, settings, collapsedCats]);

  function toggleCategory(key: string) {
    setCollapsedCats((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  function handleLongPress(id: number) {
    const sub = items.find((s) => s.id === id);
    if (!sub) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    const buttons: { text: string; onPress?: () => void; style?: 'cancel' | 'destructive' }[] = [
      { text: 'Düzenle', onPress: () => router.push(`/subscription/${id}`) },
    ];
    if (!sub.end_date) {
      if (isPaused(sub)) {
        buttons.push({
          text: 'Devam ettir',
          onPress: async () => {
            await resume(id, today);
            const fresh = useSubscriptions.getState().getById(id);
            if (fresh) await scheduleForSubscription(fresh, settings);
          },
        });
      } else {
        buttons.push({
          text: 'Durakla',
          onPress: async () => {
            await pause(id, today);
            await cancelForSubscription(id);
          },
        });
      }
      buttons.push({
        text: 'İptal et',
        style: 'destructive',
        onPress: async () => {
          await cancel(id, today);
          await cancelForSubscription(id);
        },
      });
    } else {
      buttons.push({
        text: 'Tekrar aktifleştir',
        onPress: async () => {
          await reactivate(id);
          const fresh = useSubscriptions.getState().getById(id);
          if (fresh) await scheduleForSubscription(fresh, settings);
        },
      });
    }
    buttons.push({ text: 'Kapat', style: 'cancel' });
    Alert.alert(sub.name, undefined, buttons);
  }

  // Üst panel (hero + 7 gün + filtre + sırala) — tüm liste tiplerinde aynı
  function renderHeader() {
    if (items.length === 0) return null;
    return (
      <View>
        {/* HERO */}
        <View style={[styles.hero, { backgroundColor: theme.colors.primaryContainer }]}>
          <Text style={[styles.heroLabel, { color: theme.colors.onPrimaryContainer }]}>
            BU AY {settings.include_yearly_in_monthly ? '· yıllıklar dahil' : '· yıllıklar hariç'}
          </Text>
          <Text style={[styles.heroAmount, { color: theme.colors.onPrimaryContainer }]}>
            {formatAmount(monthly, 'TRY', 0)}
          </Text>
          <View style={styles.heroFooter}>
            <View style={styles.heroStat}>
              <Text style={[styles.heroStatValue, { color: theme.colors.onPrimaryContainer }]}>
                {totals.activeCount}
              </Text>
              <Text style={[styles.heroStatLabel, { color: theme.colors.onPrimaryContainer, opacity: 0.7 }]}>
                aktif
              </Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={[styles.heroStatValue, { color: theme.colors.onPrimaryContainer }]}>
                {formatAmount(totals.yearly, 'TRY', 0)}
              </Text>
              <Text style={[styles.heroStatLabel, { color: theme.colors.onPrimaryContainer, opacity: 0.7 }]}>
                yıllık
              </Text>
            </View>
            {totals.trialCount > 0 && (
              <>
                <View style={styles.heroDivider} />
                <View style={styles.heroStat}>
                  <Text style={[styles.heroStatValue, { color: theme.colors.onPrimaryContainer }]}>
                    {totals.trialCount}
                  </Text>
                  <Text style={[styles.heroStatLabel, { color: theme.colors.onPrimaryContainer, opacity: 0.7 }]}>
                    deneme
                  </Text>
                </View>
              </>
            )}
          </View>
        </View>

        {/* 7 GÜN */}
        {upcoming.items.length > 0 && (
          <Pressable style={styles.upcoming} onPress={() => {}}>
            <View style={[styles.upcomingDot, { backgroundColor: theme.colors.tertiary }]} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyMedium" style={{ color: theme.colors.onBackground, fontWeight: '600' }}>
                Önümüzdeki 7 gün · {upcoming.items.length} ödeme
              </Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 1 }}>
                {upcoming.items.slice(0, 3).map((u) => u.sub.name).join(', ')}
                {upcoming.items.length > 3 ? `, +${upcoming.items.length - 3}` : ''}
              </Text>
            </View>
            <Text variant="titleMedium" style={{ color: theme.colors.onBackground, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
              {formatAmount(upcoming.totalTry, 'TRY', 0)}
            </Text>
          </Pressable>
        )}

        <Divider style={{ backgroundColor: theme.colors.outlineVariant }} />

        {/* Filtre + sırala */}
        <View style={styles.controls}>
          <View style={styles.filterChips}>
            {(Object.keys(FILTER_LABELS) as Filter[]).map((f) => (
              <Chip
                key={f}
                compact
                selected={filter === f}
                onPress={() => setFilter(f)}
                showSelectedCheck={false}
                style={styles.chip}
              >
                {FILTER_LABELS[f]}
              </Chip>
            ))}
          </View>
          <Menu
            visible={sortMenuOpen}
            onDismiss={() => setSortMenuOpen(false)}
            anchor={
              <IconButton icon="sort" size={20} onPress={() => setSortMenuOpen(true)} />
            }
          >
            {(Object.keys(SORT_LABELS) as Sort[]).map((s) => (
              <Menu.Item
                key={s}
                title={SORT_LABELS[s]}
                leadingIcon={sort === s ? 'check' : undefined}
                onPress={() => {
                  setSort(s);
                  setSortMenuOpen(false);
                }}
              />
            ))}
          </Menu>
        </View>

        <Divider style={{ backgroundColor: theme.colors.outlineVariant }} />
      </View>
    );
  }

  function renderEmpty() {
    if (items.length === 0) {
      return (
        <View style={styles.empty}>
          <MaterialCommunityIcons name="receipt-text-outline" size={56} color={theme.colors.onSurfaceVariant} />
          <Text variant="titleMedium" style={{ marginTop: 20, fontWeight: '600' }}>
            Henüz aboneliğin yok
          </Text>
          <Text variant="bodyMedium" style={{ marginTop: 6, textAlign: 'center', color: theme.colors.onSurfaceVariant }}>
            Sağ alttaki + ile ilk aboneliğini ekle.
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.empty}>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}>
          Bu filtrede gösterilecek abonelik yok.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {sort === 'category' && items.length > 0 ? (
        <SectionList
          sections={sections as any}
          keyExtractor={(item: any) => String(item.id)}
          contentContainerStyle={{ paddingBottom: 96 }}
          stickySectionHeadersEnabled={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />
          }
          ListHeaderComponent={renderHeader}
          renderSectionHeader={({ section }: any) => {
            const collapsed = collapsedCats.has(section.key);
            return (
              <Pressable
                style={[styles.sectionHeader, { backgroundColor: theme.colors.background }]}
                onPress={() => toggleCategory(section.key)}
              >
                <MaterialCommunityIcons
                  name={collapsed ? 'chevron-right' : 'chevron-down'}
                  size={18}
                  color={theme.colors.onSurfaceVariant}
                />
                <Text style={styles.sectionTitle}>{section.title}</Text>
                <Text style={[styles.sectionCount, { color: theme.colors.onSurfaceVariant }]}>
                  {section.rawCount}
                </Text>
                <View style={{ flex: 1 }} />
                <Text style={styles.sectionTotal}>
                  {formatAmount(section.total, 'TRY', 0)}/ay
                </Text>
              </Pressable>
            );
          }}
          renderItem={({ item }: any) => (
            <>
              <SubscriptionCard
                sub={item}
                onPress={() => router.push(`/subscription/${item.id}`)}
                onLongPress={() => handleLongPress(item.id)}
              />
              <Divider style={{ marginLeft: 78, backgroundColor: theme.colors.outlineVariant }} />
            </>
          )}
          ListEmptyComponent={renderEmpty}
        />
      ) : (
        <FlatList
          data={flatSorted}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ paddingBottom: 96 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />
          }
          ListHeaderComponent={renderHeader}
          ItemSeparatorComponent={() => (
            <Divider style={{ marginLeft: 78, backgroundColor: theme.colors.outlineVariant }} />
          )}
          renderItem={({ item }) => (
            <SubscriptionCard
              sub={item}
              onPress={() => router.push(`/subscription/${item.id}`)}
              onLongPress={() => handleLongPress(item.id)}
            />
          )}
          ListEmptyComponent={renderEmpty}
        />
      )}

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color={theme.colors.onPrimary}
        onPress={() => router.push('/subscription/catalog')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 20,
    gap: 6,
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
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 12,
  },
  heroStat: { gap: 1 },
  heroStatValue: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  heroStatLabel: { fontSize: 11, fontWeight: '500' },
  heroDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  upcoming: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  upcomingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 4,
    gap: 4,
  },
  filterChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  chip: { },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    paddingTop: 18,
    gap: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  sectionCount: { fontSize: 12, fontWeight: '600' },
  sectionTotal: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 32, paddingTop: 64 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    borderRadius: 16,
  },
});
