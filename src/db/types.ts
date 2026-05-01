export type Currency = 'TRY' | 'USD' | 'EUR';
export type BillingCycle = 'monthly' | 'yearly' | 'weekly';

export interface Subscription {
  id: number;
  catalog_id: string | null;
  name: string;
  icon_slug: string | null;
  icon_color: string | null;
  custom_logo_uri: string | null;
  amount: number;
  currency: Currency;
  billing_cycle: BillingCycle;
  billing_day: number;
  start_date: string;
  end_date: string | null;
  account: string | null;
  notes: string | null;
  is_trial: boolean;
  trial_end_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Pause {
  id: number;
  subscription_id: number;
  start_date: string;
  end_date: string | null;
}

export interface PriceHistoryEntry {
  id: number;
  subscription_id: number;
  amount: number;
  currency: Currency;
  effective_from: string;
}

export interface SubscriptionWithPauses extends Subscription {
  pauses: Pause[];
  priceHistory: PriceHistoryEntry[];
}

export type SubscriptionInput = Omit<
  Subscription,
  'id' | 'created_at' | 'updated_at'
>;

export type ThemeMode = 'system' | 'light' | 'dark';

export interface SettingsMap {
  usd_to_try: number;
  eur_to_try: number;
  notifications_enabled: boolean;
  reminder_offsets: number[];
  include_yearly_in_monthly: boolean;
  theme_mode: ThemeMode;
  rates_updated_at: string | null;
  monthly_budget_try: number;     // 0 = limit yok
  biometric_lock: boolean;
}

export const DEFAULT_SETTINGS: SettingsMap = {
  usd_to_try: 40,
  eur_to_try: 43,
  notifications_enabled: true,
  reminder_offsets: [1],
  include_yearly_in_monthly: false,
  theme_mode: 'system',
  rates_updated_at: null,
  monthly_budget_try: 0,
  biometric_lock: false,
};

export interface CatalogItem {
  id: string;
  name: string;
  category: CatalogCategory;
  iconSlug: string | null;
  color: string;
  defaultCurrency: Currency;
  aliases?: string[];
}

export type CatalogCategory =
  | 'music'
  | 'video'
  | 'ai'
  | 'developer'
  | 'cloud'
  | 'gaming'
  | 'productivity'
  | 'vpn-security'
  | 'design'
  | 'education'
  | 'health'
  | 'news'
  | 'other';

export const CATEGORY_LABELS: Record<CatalogCategory, string> = {
  music: 'Müzik',
  video: 'Film & Dizi',
  ai: 'Yapay Zeka',
  developer: 'Geliştirici',
  cloud: 'Bulut & Depolama',
  gaming: 'Oyun',
  productivity: 'Verimlilik',
  'vpn-security': 'VPN & Güvenlik',
  design: 'Tasarım',
  education: 'Eğitim',
  health: 'Spor & Sağlık',
  news: 'Haber & Dergi',
  other: 'Diğer',
};
