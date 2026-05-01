import React, { useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import {
  TextInput,
  Button,
  SegmentedButtons,
  Text,
  HelperText,
  Switch,
  useTheme,
} from 'react-native-paper';
import { DatePickerModal, registerTranslation, tr as paperTr } from 'react-native-paper-dates';
import { format, parseISO } from 'date-fns';
import { tr as trLocale } from 'date-fns/locale';

import type {
  Currency,
  BillingCycle,
  SubscriptionInput,
  CatalogItem,
} from '@/src/db/types';
import { Logo } from './Logo';

registerTranslation('tr', paperTr);

export interface FormInitial {
  name?: string;
  catalog_id?: string | null;
  icon_slug?: string | null;
  icon_color?: string | null;
  custom_logo_uri?: string | null;
  amount?: number;
  currency?: Currency;
  billing_cycle?: BillingCycle;
  billing_day?: number;
  start_date?: string;
  end_date?: string | null;
  account?: string | null;
  notes?: string | null;
  is_trial?: boolean;
  trial_end_date?: string | null;
}

interface Props {
  initial?: FormInitial;
  catalogItem?: CatalogItem;
  submitLabel?: string;
  onSubmit: (input: SubscriptionInput) => Promise<void> | void;
  onCancel?: () => void;
}

export function SubscriptionForm({
  initial,
  catalogItem,
  submitLabel = 'Kaydet',
  onSubmit,
  onCancel,
}: Props) {
  const theme = useTheme();
  const [name, setName] = useState(initial?.name ?? catalogItem?.name ?? '');
  const [amount, setAmount] = useState(initial?.amount != null ? String(initial.amount) : '');
  const [currency, setCurrency] = useState<Currency>(
    initial?.currency ?? catalogItem?.defaultCurrency ?? 'TRY',
  );
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initial?.billing_cycle ?? 'monthly');
  const [billingDay, setBillingDay] = useState(
    initial?.billing_day != null ? String(initial.billing_day) : '1',
  );
  const [startDate, setStartDate] = useState<Date>(
    initial?.start_date ? parseISO(initial.start_date) : new Date(),
  );
  const [account, setAccount] = useState(initial?.account ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [showDate, setShowDate] = useState(false);
  const [isTrial, setIsTrial] = useState(initial?.is_trial ?? false);
  const [trialEndDate, setTrialEndDate] = useState<Date | null>(
    initial?.trial_end_date ? parseISO(initial.trial_end_date) : null,
  );
  const [showTrialDate, setShowTrialDate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const iconSlug = initial?.icon_slug ?? catalogItem?.iconSlug ?? null;
  const iconColor = initial?.icon_color ?? catalogItem?.color ?? null;
  const customUri = initial?.custom_logo_uri ?? null;

  const dayHint = billingCycle === 'weekly'
    ? 'Haftanın günü (0=Pazar, 6=Cumartesi)'
    : billingCycle === 'yearly'
    ? 'Ayın günü (yıl boyunca aynı gün, 1-30)'
    : 'Ayın günü (1-30)';

  function clampBillingDay() {
    const n = parseInt(billingDay, 10);
    if (!Number.isFinite(n)) {
      setBillingDay(billingCycle === 'weekly' ? '0' : '1');
      return;
    }
    if (billingCycle === 'weekly') {
      const clamped = Math.min(6, Math.max(0, n));
      setBillingDay(String(clamped));
    } else {
      const clamped = Math.min(30, Math.max(1, n));
      setBillingDay(String(clamped));
    }
  }

  async function handleSubmit() {
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError('İsim boş olamaz.');
      return;
    }
    const amt = parseFloat(amount.replace(',', '.'));
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Geçerli bir tutar gir.');
      return;
    }
    let day = parseInt(billingDay, 10);
    if (!Number.isFinite(day)) {
      setError('Geçerli bir ödeme günü gir.');
      return;
    }
    if (billingCycle === 'weekly') {
      day = Math.min(6, Math.max(0, day));
    } else {
      day = Math.min(30, Math.max(1, day));
    }

    if (isTrial && !trialEndDate) {
      setError('Deneme süresinin bitiş tarihini seç.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        catalog_id: initial?.catalog_id ?? catalogItem?.id ?? null,
        name: trimmed,
        icon_slug: iconSlug,
        icon_color: iconColor,
        custom_logo_uri: customUri,
        amount: amt,
        currency,
        billing_cycle: billingCycle,
        billing_day: day,
        start_date: format(startDate, 'yyyy-MM-dd'),
        end_date: initial?.end_date ?? null,
        account: account.trim() || null,
        notes: notes.trim() || null,
        is_trial: isTrial,
        trial_end_date: isTrial && trialEndDate ? format(trialEndDate, 'yyyy-MM-dd') : null,
      });
    } catch (e: any) {
      setError(e?.message ?? 'Kaydedilemedi.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.logoRow}>
        <Logo iconSlug={iconSlug} iconColor={iconColor} customUri={customUri} name={name || '?'} size={64} />
      </View>

      <TextInput
        label="İsim"
        value={name}
        onChangeText={setName}
        mode="outlined"
        style={styles.field}
      />

      <TextInput
        label="Tutar"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        mode="outlined"
        style={styles.field}
      />

      <Text variant="labelMedium" style={styles.label}>Para birimi</Text>
      <SegmentedButtons
        value={currency}
        onValueChange={(v) => setCurrency(v as Currency)}
        buttons={[
          { value: 'TRY', label: '₺ TRY' },
          { value: 'USD', label: '$ USD' },
          { value: 'EUR', label: '€ EUR' },
        ]}
      />

      <Text variant="labelMedium" style={styles.label}>Faturalandırma</Text>
      <SegmentedButtons
        value={billingCycle}
        onValueChange={(v) => {
          setBillingCycle(v as BillingCycle);
          // döngü değişince günü doğru aralığa çek
          const n = parseInt(billingDay, 10);
          if (Number.isFinite(n)) {
            if (v === 'weekly') setBillingDay(String(Math.min(6, Math.max(0, n))));
            else setBillingDay(String(Math.min(30, Math.max(1, n))));
          }
        }}
        buttons={[
          { value: 'monthly', label: 'Aylık' },
          { value: 'yearly', label: 'Yıllık' },
          { value: 'weekly', label: 'Haftalık' },
        ]}
      />

      <TextInput
        label="Ödeme günü"
        value={billingDay}
        onChangeText={setBillingDay}
        onBlur={clampBillingDay}
        keyboardType="number-pad"
        mode="outlined"
        style={styles.field}
      />
      <HelperText type="info" visible>{dayHint}</HelperText>

      <Button
        mode="outlined"
        icon="calendar"
        onPress={() => setShowDate(true)}
        style={styles.field}
      >
        Başlangıç: {format(startDate, 'd MMMM yyyy', { locale: trLocale })}
      </Button>
      <DatePickerModal
        locale="tr"
        mode="single"
        visible={showDate}
        onDismiss={() => setShowDate(false)}
        date={startDate}
        onConfirm={({ date }) => {
          setShowDate(false);
          if (date) setStartDate(date);
        }}
      />

      <View style={[styles.trialRow, { backgroundColor: theme.colors.surfaceVariant }]}>
        <View style={{ flex: 1 }}>
          <Text variant="bodyLarge">Bu bir deneme aboneliği</Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Deneme bitmeden 1 gün önce hatırlatma gönderilir.
          </Text>
        </View>
        <Switch value={isTrial} onValueChange={setIsTrial} />
      </View>

      {isTrial && (
        <Button
          mode="outlined"
          icon="calendar-clock"
          onPress={() => setShowTrialDate(true)}
          style={styles.field}
        >
          Deneme bitişi: {trialEndDate ? format(trialEndDate, 'd MMMM yyyy', { locale: trLocale }) : 'Seç'}
        </Button>
      )}
      {isTrial && (
        <DatePickerModal
          locale="tr"
          mode="single"
          visible={showTrialDate}
          onDismiss={() => setShowTrialDate(false)}
          date={trialEndDate ?? new Date()}
          onConfirm={({ date }) => {
            setShowTrialDate(false);
            if (date) setTrialEndDate(date);
          }}
        />
      )}

      <TextInput
        label="Hesap / Kart (opsiyonel)"
        value={account}
        onChangeText={setAccount}
        mode="outlined"
        placeholder="Örn. İş Bankası kredi kartı"
        style={styles.field}
      />

      <TextInput
        label="Not (opsiyonel)"
        value={notes}
        onChangeText={setNotes}
        mode="outlined"
        multiline
        numberOfLines={3}
        style={styles.field}
      />

      {error && (
        <Text style={{ color: theme.colors.error, marginVertical: 8 }}>{error}</Text>
      )}

      <View style={styles.actions}>
        {onCancel && (
          <Button mode="text" onPress={onCancel} style={{ flex: 1 }}>
            İptal
          </Button>
        )}
        <Button
          mode="contained"
          onPress={handleSubmit}
          loading={submitting}
          disabled={submitting}
          style={{ flex: 2 }}
        >
          {submitLabel}
        </Button>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 4, paddingBottom: 48 },
  logoRow: { alignItems: 'center', marginBottom: 8 },
  field: { marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  label: { marginTop: 16, marginBottom: 4 },
  actions: { flexDirection: 'row', marginTop: 24, gap: 8 },
  trialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    marginTop: 16,
  },
});
