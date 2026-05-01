import { getDb } from './index';
import type {
  Subscription,
  SubscriptionInput,
  SubscriptionWithPauses,
  Pause,
  PriceHistoryEntry,
  SettingsMap,
} from './types';
import { DEFAULT_SETTINGS } from './types';

const nowIso = () => new Date().toISOString();
const todayIso = () => new Date().toISOString().slice(0, 10);

interface SubscriptionRow extends Omit<Subscription, 'is_trial'> {
  is_trial: number;
}

function rowToSubscription(r: SubscriptionRow): Subscription {
  return { ...r, is_trial: !!r.is_trial };
}

export async function listSubscriptions(): Promise<SubscriptionWithPauses[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<SubscriptionRow>(
    'SELECT * FROM subscriptions ORDER BY (end_date IS NOT NULL), name COLLATE NOCASE',
  );
  if (rows.length === 0) return [];
  const subs = rows.map(rowToSubscription);
  const ids = subs.map((s) => s.id);
  const placeholders = ids.map(() => '?').join(',');
  const pauses = await db.getAllAsync<Pause>(
    `SELECT * FROM pauses WHERE subscription_id IN (${placeholders}) ORDER BY start_date`,
    ids,
  );
  const history = await db.getAllAsync<PriceHistoryEntry>(
    `SELECT * FROM price_history WHERE subscription_id IN (${placeholders}) ORDER BY effective_from`,
    ids,
  );
  const pausesById = new Map<number, Pause[]>();
  const historyById = new Map<number, PriceHistoryEntry[]>();
  for (const p of pauses) {
    const arr = pausesById.get(p.subscription_id) ?? [];
    arr.push(p);
    pausesById.set(p.subscription_id, arr);
  }
  for (const h of history) {
    const arr = historyById.get(h.subscription_id) ?? [];
    arr.push(h);
    historyById.set(h.subscription_id, arr);
  }
  return subs.map((s) => ({
    ...s,
    pauses: pausesById.get(s.id) ?? [],
    priceHistory: historyById.get(s.id) ?? [],
  }));
}

export async function getSubscription(
  id: number,
): Promise<SubscriptionWithPauses | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<SubscriptionRow>(
    'SELECT * FROM subscriptions WHERE id = ?',
    [id],
  );
  if (!row) return null;
  const sub = rowToSubscription(row);
  const pauses = await db.getAllAsync<Pause>(
    'SELECT * FROM pauses WHERE subscription_id = ? ORDER BY start_date',
    [id],
  );
  const priceHistory = await db.getAllAsync<PriceHistoryEntry>(
    'SELECT * FROM price_history WHERE subscription_id = ? ORDER BY effective_from',
    [id],
  );
  return { ...sub, pauses, priceHistory };
}

export async function createSubscription(
  input: SubscriptionInput,
): Promise<number> {
  const db = await getDb();
  const ts = nowIso();
  const result = await db.runAsync(
    `INSERT INTO subscriptions (
      catalog_id, name, icon_slug, icon_color, custom_logo_uri,
      amount, currency, billing_cycle, billing_day,
      start_date, end_date, account, notes,
      is_trial, trial_end_date,
      created_at, updated_at
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      input.catalog_id,
      input.name,
      input.icon_slug,
      input.icon_color,
      input.custom_logo_uri,
      input.amount,
      input.currency,
      input.billing_cycle,
      input.billing_day,
      input.start_date,
      input.end_date,
      input.account,
      input.notes,
      input.is_trial ? 1 : 0,
      input.trial_end_date,
      ts,
      ts,
    ],
  );
  const id = result.lastInsertRowId;
  // İlk fiyat geçmişi kaydı: başlangıç tarihinden itibaren
  await db.runAsync(
    `INSERT INTO price_history (subscription_id, amount, currency, effective_from)
     VALUES (?, ?, ?, ?)`,
    [id, input.amount, input.currency, input.start_date],
  );
  return id;
}

export async function updateSubscription(
  id: number,
  input: SubscriptionInput,
): Promise<void> {
  const db = await getDb();
  const prev = await db.getFirstAsync<SubscriptionRow>(
    'SELECT * FROM subscriptions WHERE id = ?',
    [id],
  );
  if (!prev) return;

  await db.runAsync(
    `UPDATE subscriptions SET
      catalog_id=?, name=?, icon_slug=?, icon_color=?, custom_logo_uri=?,
      amount=?, currency=?, billing_cycle=?, billing_day=?,
      start_date=?, end_date=?, account=?, notes=?,
      is_trial=?, trial_end_date=?,
      updated_at=?
    WHERE id=?`,
    [
      input.catalog_id,
      input.name,
      input.icon_slug,
      input.icon_color,
      input.custom_logo_uri,
      input.amount,
      input.currency,
      input.billing_cycle,
      input.billing_day,
      input.start_date,
      input.end_date,
      input.account,
      input.notes,
      input.is_trial ? 1 : 0,
      input.trial_end_date,
      nowIso(),
      id,
    ],
  );

  // Tutar veya para birimi değiştiyse fiyat geçmişine ekle
  if (prev.amount !== input.amount || prev.currency !== input.currency) {
    const today = todayIso();
    // Aynı tarihte zaten kayıt varsa onu güncelle, yoksa yeni satır ekle
    const existing = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM price_history WHERE subscription_id = ? AND effective_from = ?',
      [id, today],
    );
    if (existing) {
      await db.runAsync(
        'UPDATE price_history SET amount = ?, currency = ? WHERE id = ?',
        [input.amount, input.currency, existing.id],
      );
    } else {
      await db.runAsync(
        `INSERT INTO price_history (subscription_id, amount, currency, effective_from)
         VALUES (?, ?, ?, ?)`,
        [id, input.amount, input.currency, today],
      );
    }
  }
}

export async function deleteSubscription(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM subscriptions WHERE id = ?', [id]);
}

export async function cancelSubscription(
  id: number,
  endDate: string,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE subscriptions SET end_date = ?, updated_at = ? WHERE id = ?',
    [endDate, nowIso(), id],
  );
  await db.runAsync(
    'UPDATE pauses SET end_date = ? WHERE subscription_id = ? AND end_date IS NULL',
    [endDate, id],
  );
}

export async function reactivateSubscription(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE subscriptions SET end_date = NULL, updated_at = ? WHERE id = ?',
    [nowIso(), id],
  );
}

export async function pauseSubscription(
  id: number,
  startDate: string,
): Promise<void> {
  const db = await getDb();
  const open = await db.getFirstAsync<Pause>(
    'SELECT * FROM pauses WHERE subscription_id = ? AND end_date IS NULL',
    [id],
  );
  if (open) return;
  await db.runAsync(
    'INSERT INTO pauses (subscription_id, start_date, end_date) VALUES (?, ?, NULL)',
    [id, startDate],
  );
}

export async function resumeSubscription(
  id: number,
  endDate: string,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE pauses SET end_date = ? WHERE subscription_id = ? AND end_date IS NULL',
    [endDate, id],
  );
}

export async function deletePriceHistoryEntry(
  id: number,
  subscriptionId: number,
): Promise<void> {
  const db = await getDb();
  // En az bir kayıt kalmalı
  const count = await db.getFirstAsync<{ c: number }>(
    'SELECT COUNT(*) as c FROM price_history WHERE subscription_id = ?',
    [subscriptionId],
  );
  if ((count?.c ?? 0) <= 1) return;
  await db.runAsync('DELETE FROM price_history WHERE id = ?', [id]);
}

export async function getAllSettings(): Promise<SettingsMap> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
  );
  const result: SettingsMap = { ...DEFAULT_SETTINGS };
  for (const { key, value } of rows) {
    if (key === 'usd_to_try' || key === 'eur_to_try' || key === 'monthly_budget_try') {
      const n = parseFloat(value);
      if (!Number.isNaN(n)) (result as any)[key] = n;
    } else if (
      key === 'notifications_enabled' ||
      key === 'include_yearly_in_monthly' ||
      key === 'biometric_lock'
    ) {
      (result as any)[key] = value === '1';
    } else if (key === 'reminder_offsets') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) result.reminder_offsets = parsed.filter((n) => Number.isFinite(n));
      } catch {}
    } else if (key === 'theme_mode') {
      if (value === 'system' || value === 'light' || value === 'dark') {
        result.theme_mode = value;
      }
    } else if (key === 'rates_updated_at') {
      result.rates_updated_at = value || null;
    }
  }
  return result;
}

export async function setSetting<K extends keyof SettingsMap>(
  key: K,
  value: SettingsMap[K],
): Promise<void> {
  const db = await getDb();
  let serialized: string;
  if (typeof value === 'boolean') serialized = value ? '1' : '0';
  else if (typeof value === 'number') serialized = String(value);
  else if (Array.isArray(value)) serialized = JSON.stringify(value);
  else if (value === null || value === undefined) serialized = '';
  else serialized = String(value);
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, serialized],
  );
}

export async function exportAll(): Promise<{
  version: number;
  exportedAt: string;
  subscriptions: SubscriptionWithPauses[];
  settings: SettingsMap;
}> {
  return {
    version: 2,
    exportedAt: nowIso(),
    subscriptions: await listSubscriptions(),
    settings: await getAllSettings(),
  };
}

export async function importAll(data: {
  version: number;
  subscriptions: SubscriptionWithPauses[];
  settings?: SettingsMap;
}): Promise<void> {
  const db = await getDb();
  await db.execAsync('BEGIN');
  try {
    await db.execAsync('DELETE FROM price_history; DELETE FROM pauses; DELETE FROM subscriptions; DELETE FROM settings;');
    for (const s of data.subscriptions) {
      const newId = await createSubscription({
        catalog_id: s.catalog_id,
        name: s.name,
        icon_slug: s.icon_slug,
        icon_color: s.icon_color,
        custom_logo_uri: s.custom_logo_uri,
        amount: s.amount,
        currency: s.currency,
        billing_cycle: s.billing_cycle,
        billing_day: s.billing_day,
        start_date: s.start_date,
        end_date: s.end_date,
        account: s.account,
        notes: s.notes,
        is_trial: s.is_trial ?? false,
        trial_end_date: s.trial_end_date ?? null,
      });
      for (const p of s.pauses ?? []) {
        await db.runAsync(
          'INSERT INTO pauses (subscription_id, start_date, end_date) VALUES (?,?,?)',
          [newId, p.start_date, p.end_date],
        );
      }
      // createSubscription bir başlangıç price_history kaydı oluşturur — onu temizle ve aktarılanları kullan
      if (s.priceHistory && s.priceHistory.length > 0) {
        await db.runAsync('DELETE FROM price_history WHERE subscription_id = ?', [newId]);
        for (const h of s.priceHistory) {
          await db.runAsync(
            'INSERT INTO price_history (subscription_id, amount, currency, effective_from) VALUES (?,?,?,?)',
            [newId, h.amount, h.currency, h.effective_from],
          );
        }
      }
    }
    if (data.settings) {
      for (const [k, v] of Object.entries(data.settings)) {
        await setSetting(k as keyof SettingsMap, v as any);
      }
    }
    await db.execAsync('COMMIT');
  } catch (e) {
    await db.execAsync('ROLLBACK');
    throw e;
  }
}
