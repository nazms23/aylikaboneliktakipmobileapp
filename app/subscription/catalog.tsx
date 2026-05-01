import React, { useMemo, useState } from 'react';
import { View, FlatList, StyleSheet, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { Text, Searchbar, Chip, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { CATALOG, searchCatalog } from '@/src/lib/catalog';
import { CATEGORY_LABELS } from '@/src/db/types';
import type { CatalogCategory } from '@/src/db/types';
import { Logo } from '@/src/components/Logo';

const CATEGORIES: ('all' | CatalogCategory)[] = [
  'all', 'music', 'video', 'ai', 'developer', 'cloud',
  'gaming', 'productivity', 'vpn-security', 'design',
  'education', 'health', 'news',
];

const MIN_CELL_WIDTH = 96;
const GRID_PADDING = 16;
const GRID_GAP = 8;

export default function CatalogScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | CatalogCategory>('all');

  const items = useMemo(() => searchCatalog(query, category), [query, category]);

  // Ekran genişliğine göre kolon sayısı: küçük telefon 3, daha büyük 4-5
  const numColumns = Math.max(
    3,
    Math.floor((width - GRID_PADDING * 2 + GRID_GAP) / (MIN_CELL_WIDTH + GRID_GAP)),
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <Searchbar
          placeholder="Servis ara..."
          value={query}
          onChangeText={setQuery}
          style={styles.search}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          style={styles.chipScroll}
        >
          {CATEGORIES.map((c) => (
            <Chip
              key={c}
              selected={category === c}
              onPress={() => setCategory(c)}
              style={styles.chip}
              showSelectedCheck={false}
            >
              {c === 'all' ? 'Hepsi' : CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </ScrollView>
      </View>

      <FlatList
        key={`cols-${numColumns}`}
        data={items}
        keyExtractor={(it) => it.id}
        numColumns={numColumns}
        contentContainerStyle={styles.gridContent}
        columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
        renderItem={({ item }) => (
          <Pressable
            style={[styles.cell, { flexBasis: `${100 / numColumns}%` }]}
            onPress={() =>
              router.replace({
                pathname: '/subscription/new',
                params: { catalogId: item.id },
              })
            }
          >
            <Logo iconSlug={item.iconSlug} iconColor={item.color} name={item.name} size={56} />
            <Text variant="bodySmall" numberOfLines={2} style={styles.cellLabel}>
              {item.name}
            </Text>
          </Pressable>
        )}
        ListFooterComponent={
          <Pressable
            style={[styles.customCell, { borderColor: theme.colors.outline }]}
            onPress={() => router.replace('/subscription/new')}
          >
            <MaterialIcons name="add-circle-outline" size={28} color={theme.colors.primary} />
            <Text variant="titleSmall" style={{ marginLeft: 12 }}>
              Listede yok / Özel ekle
            </Text>
          </Pressable>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}>
              Sonuç yok. "Özel ekle" ile elle girebilirsin.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingTop: 4 },
  search: { margin: 12, marginBottom: 8 },
  chipScroll: { flexGrow: 0, maxHeight: 48 },
  chipRow: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    alignItems: 'center',
    gap: 8,
  },
  chip: { },
  gridContent: { paddingHorizontal: GRID_PADDING - 4, paddingVertical: 8, paddingBottom: 24 },
  columnWrapper: { },
  cell: { alignItems: 'center', padding: 12, gap: 8 },
  cellLabel: { textAlign: 'center' },
  customCell: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    justifyContent: 'center',
  },
  empty: { padding: 32, alignItems: 'center' },
});
