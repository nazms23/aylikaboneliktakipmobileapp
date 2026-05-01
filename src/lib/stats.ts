import {
  addMonths,
  addYears,
  addDays,
  differenceInCalendarDays,
  isAfter,
  isBefore,
  parseISO,
  setDate,
  startOfDay,
  startOfYear,
  isValid,
  max as maxDate,
  min as minDate,
} from 'date-fns';
import type {
  SubscriptionWithPauses,
  Currency,
  SettingsMap,
  PriceHistoryEntry,
} from '../db/types';

const WEEKS_PER_MONTH = 4.345;
const WEEKS_PER_YEAR = 52;
const DAYS_PER_MONTH = 30.4375;

export function toTry(amount: number, currency: Currency, settings: SettingsMap): number {
  switch (currency) {
    case 'TRY': return amount;
    case 'USD': return amount * settings.usd_to_try;
    case 'EUR': return amount * settings.eur_to_try;
  }
}

export function isActive(s: SubscriptionWithPauses, at: Date = new Date()): boolean {
  if (s.end_date && !isAfter(parseISO(s.end_date), at)) return false;
  if (isAfter(parseISO(s.start_date), at)) return false;
  for (const p of s.pauses) {
    const ps = parseISO(p.start_date);
    if (!isAfter(ps, at)) {
      if (!p.end_date || isAfter(parseISO(p.end_date), at)) return false;
    }
  }
  return true;
}

export function isPaused(s: SubscriptionWithPauses, at: Date = new Date()): boolean {
  if (s.end_date && !isAfter(parseISO(s.end_date), at)) return false;
  for (const p of s.pauses) {
    const ps = parseISO(p.start_date);
    if (!isAfter(ps, at) && !p.end_date) return true;
  }
  return false;
}

export function isOnTrial(s: SubscriptionWithPauses, at: Date = new Date()): boolean {
  if (!s.is_trial || !s.trial_end_date) return false;
  return !isAfter(at, parseISO(s.trial_end_date));
}

/**
 * Aboneliğin başlangıçtan bugüne kadar kaç ay aktif olduğunu hesaplar.
 * Duraklama dönemleri çıkarılır.
 */
export function monthsActive(s: SubscriptionWithPauses, until: Date = new Date()): number {
  const start = parseISO(s.start_date);
  if (!isValid(start)) return 0;
  const end = s.end_date && isBefore(parseISO(s.end_date), until)
    ? parseISO(s.end_date)
    : until;
  if (!isAfter(end, start)) return 0;
  const totalDays = differenceInCalendarDays(end, start);
  const pausedDays = pausedDaysInRange(s, start, end);
  return Math.max(0, (totalDays - pausedDays) / DAYS_PER_MONTH);
}

function pausedDaysInRange(s: SubscriptionWithPauses, from: Date, to: Date): number {
  let days = 0;
  for (const p of s.pauses) {
    const ps = parseISO(p.start_date);
    const pe = p.end_date ? parseISO(p.end_date) : to;
    const cs = isAfter(ps, from) ? ps : from;
    const ce = isBefore(pe, to) ? pe : to;
    if (isAfter(ce, cs)) days += differenceInCalendarDays(ce, cs);
  }
  return days;
}

interface PriceSegment {
  from: Date;
  to: Date;
  amount: number;
  currency: Currency;
}

/** Aboneliğin tüm fiyat segmentlerini döner (geçmiş fiyat değişiklikleri dahil). */
function priceSegments(s: SubscriptionWithPauses, until: Date): PriceSegment[] {
  const start = parseISO(s.start_date);
  const end = s.end_date && isBefore(parseISO(s.end_date), until)
    ? parseISO(s.end_date)
    : until;
  if (!isAfter(end, start)) return [];

  // Fallback: hiç price_history yoksa tek segment
  if (!s.priceHistory || s.priceHistory.length === 0) {
    return [{ from: start, to: end, amount: s.amount, currency: s.currency }];
  }

  const sorted = [...s.priceHistory].sort((a, b) =>
    a.effective_from.localeCompare(b.effective_from),
  );

  const segments: PriceSegment[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const next = sorted[i + 1];
    const segStart = maxDate([parseISO(cur.effective_from), start]);
    const segEnd = next ? minDate([parseISO(next.effective_from), end]) : end;
    if (isAfter(segEnd, segStart)) {
      segments.push({
        from: segStart,
        to: segEnd,
        amount: cur.amount,
        currency: cur.currency,
      });
    }
  }
  return segments;
}

/** Belirli bir tarihteki etkin fiyatı döner. */
export function priceOn(s: SubscriptionWithPauses, at: Date = new Date()): { amount: number; currency: Currency } {
  if (!s.priceHistory || s.priceHistory.length === 0) {
    return { amount: s.amount, currency: s.currency };
  }
  const sorted = [...s.priceHistory].sort((a, b) =>
    a.effective_from.localeCompare(b.effective_from),
  );
  let active: PriceHistoryEntry = sorted[0];
  for (const h of sorted) {
    if (!isAfter(parseISO(h.effective_from), at)) active = h;
  }
  return { amount: active.amount, currency: active.currency };
}

/** Fiyat geçmişi ve duraklamaları dikkate alarak TRY karşılığı kümülatif ödeme. */
export function totalPaidTry(
  s: SubscriptionWithPauses,
  settings: SettingsMap,
  rangeFrom?: Date,
  rangeTo?: Date,
): number {
  const upTo = rangeTo ?? new Date();
  const segments = priceSegments(s, upTo);
  let total = 0;
  for (const seg of segments) {
    const segFrom = rangeFrom && isAfter(rangeFrom, seg.from) ? rangeFrom : seg.from;
    const segTo = seg.to;
    if (!isAfter(segTo, segFrom)) continue;
    const days = differenceInCalendarDays(segTo, segFrom)
      - pausedDaysInRange(s, segFrom, segTo);
    if (days <= 0) continue;
    const amountTry = toTry(seg.amount, seg.currency, settings);
    const months = days / DAYS_PER_MONTH;
    switch (s.billing_cycle) {
      case 'monthly': total += amountTry * months; break;
      case 'yearly':  total += amountTry * (months / 12); break;
      case 'weekly':  total += amountTry * months * WEEKS_PER_MONTH; break;
    }
  }
  return total;
}

/** Aylık eşdeğer (yıllık /12, haftalık × 4.345). */
export function monthlyEquivalentTry(s: SubscriptionWithPauses, settings: SettingsMap): number {
  const a = toTry(s.amount, s.currency, settings);
  switch (s.billing_cycle) {
    case 'monthly': return a;
    case 'yearly': return a / 12;
    case 'weekly': return a * WEEKS_PER_MONTH;
  }
}

/** Yıllık eşdeğer. */
export function yearlyEquivalentTry(s: SubscriptionWithPauses, settings: SettingsMap): number {
  const a = toTry(s.amount, s.currency, settings);
  switch (s.billing_cycle) {
    case 'monthly': return a * 12;
    case 'yearly': return a;
    case 'weekly': return a * WEEKS_PER_YEAR;
  }
}

export interface SummaryTotals {
  monthlyExclYearly: number;
  monthlyInclYearly: number;
  yearly: number;
  totalPaid: number;
  thisYearPaid: number;
  activeCount: number;
  pausedCount: number;
  trialCount: number;
}

export function summarize(
  subs: SubscriptionWithPauses[],
  settings: SettingsMap,
): SummaryTotals {
  let monthlyExcl = 0;
  let monthlyIncl = 0;
  let yearly = 0;
  let total = 0;
  let thisYear = 0;
  let active = 0;
  let paused = 0;
  let trial = 0;

  const yearStart = startOfYear(new Date());

  for (const s of subs) {
    const isPausedNow = isPaused(s);
    const isActiveNow = isActive(s);
    if (isActiveNow) active += 1;
    if (isPausedNow) paused += 1;
    if (isOnTrial(s)) trial += 1;

    total += totalPaidTry(s, settings);
    thisYear += totalPaidTry(s, settings, yearStart);

    if (!isActiveNow) continue;

    monthlyIncl += monthlyEquivalentTry(s, settings);
    yearly += yearlyEquivalentTry(s, settings);
    if (s.billing_cycle !== 'yearly') {
      monthlyExcl += monthlyEquivalentTry(s, settings);
    }
  }

  return {
    monthlyExclYearly: monthlyExcl,
    monthlyInclYearly: monthlyIncl,
    yearly,
    totalPaid: total,
    thisYearPaid: thisYear,
    activeCount: active,
    pausedCount: paused,
    trialCount: trial,
  };
}

/** Bir sonraki ödeme tarihini hesaplar. */
export function nextBillingDate(s: SubscriptionWithPauses, from: Date = new Date()): Date {
  const start = parseISO(s.start_date);
  const f = startOfDay(from);
  if (s.billing_cycle === 'monthly') {
    let candidate = setDate(f, Math.min(s.billing_day, 28));
    if (isBefore(candidate, f)) candidate = addMonths(candidate, 1);
    return candidate;
  }
  if (s.billing_cycle === 'yearly') {
    let candidate = new Date(f.getFullYear(), start.getMonth(), Math.min(s.billing_day, 28));
    if (isBefore(candidate, f)) candidate = addYears(candidate, 1);
    return candidate;
  }
  // weekly: billing_day = 0..6 (Pazar..Cumartesi)
  const targetDay = s.billing_day % 7;
  let candidate = f;
  while (candidate.getDay() !== targetDay) candidate = addDays(candidate, 1);
  return candidate;
}

/** Önümüzdeki N gün içindeki ödemeleri ve toplamı döner. */
export function upcomingInDays(
  subs: SubscriptionWithPauses[],
  settings: SettingsMap,
  days: number,
): { items: { sub: SubscriptionWithPauses; date: Date }[]; totalTry: number } {
  const now = new Date();
  const cutoff = addDays(now, days);
  const items: { sub: SubscriptionWithPauses; date: Date }[] = [];
  let totalTry = 0;
  for (const s of subs) {
    if (!isActive(s)) continue;
    const d = nextBillingDate(s, now);
    if (!isAfter(d, cutoff)) {
      items.push({ sub: s, date: d });
      totalTry += toTry(s.amount, s.currency, settings);
    }
  }
  items.sort((a, b) => a.date.getTime() - b.date.getTime());
  return { items, totalTry };
}

/** Deneme süresi kaç gün sonra biter (negatif = bitti). */
export function trialDaysRemaining(s: SubscriptionWithPauses): number | null {
  if (!s.is_trial || !s.trial_end_date) return null;
  return differenceInCalendarDays(parseISO(s.trial_end_date), startOfDay(new Date()));
}
