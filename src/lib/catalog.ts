import catalogData from '../../assets/data/catalog.json';
import type { CatalogItem, CatalogCategory } from '../db/types';

export const CATALOG: CatalogItem[] = catalogData as CatalogItem[];

const TR_LOWER: Record<string, string> = {
  İ: 'i', I: 'ı', Ş: 'ş', Ğ: 'ğ', Ü: 'ü', Ö: 'ö', Ç: 'ç',
};

export function trLower(s: string): string {
  let out = '';
  for (const ch of s) out += TR_LOWER[ch] ?? ch.toLowerCase();
  return out;
}

export function searchCatalog(
  query: string,
  category?: CatalogCategory | 'all',
): CatalogItem[] {
  const q = trLower(query.trim());
  return CATALOG.filter((item) => {
    if (category && category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    if (trLower(item.name).includes(q)) return true;
    if (item.aliases?.some((a) => trLower(a).includes(q))) return true;
    return false;
  });
}

export function getCatalogItem(id: string): CatalogItem | undefined {
  return CATALOG.find((c) => c.id === id);
}
