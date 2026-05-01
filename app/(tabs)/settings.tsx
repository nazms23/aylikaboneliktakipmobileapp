import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  TextInput,
  Switch,
  Button,
  Card,
  Chip,
  SegmentedButtons,
  useTheme,
  Portal,
  Dialog,
  Snackbar,
  IconButton,
} from 'react-native-paper';
import { format, parseISO } from 'date-fns';
import { tr as trLocale } from 'date-fns/locale';

import { useSettings } from '@/src/store/settings';
import { useSubscriptions } from '@/src/store/subscriptions';
import { ensurePermission, rescheduleAll } from '@/src/lib/notifications';
import { exportToFile, importFromFile } from '@/src/lib/backup';
import { fetchRates } from '@/src/lib/exchangeRates';
import { authenticate, isBiometricAvailable } from '@/src/lib/biometric';
import type { ThemeMode } from '@/src/db/types';

const PRESET_OFFSETS = [0, 1, 3, 5, 7];

export default function SettingsScreen() {
  const theme = useTheme();
  const settings = useSettings((s) => s.settings);
  const setSetting = useSettings((s) => s.set);
  const items = useSubscriptions((s) => s.items);
  const refresh = useSubscriptions((s) => s.refresh);

  const [usd, setUsd] = useState(String(settings.usd_to_try));
  const [eur, setEur] = useState(String(settings.eur_to_try));
  const [budget, setBudget] = useState(String(settings.monthly_budget_try || ''));
  const [customOffset, setCustomOffset] = useState('');
  const [snack, setSnack] = useState<string | null>(null);
  const [confirmImport, setConfirmImport] = useState(false);
  const [fetchingRates, setFetchingRates] = useState(false);

  async function toggleBiometric(enabled: boolean) {
    if (enabled) {
      const available = await isBiometricAvailable();
      if (!available) {
        setSnack('Bu cihazda biyometri yok veya kayıtlı değil.');
        return;
      }
      const ok = await authenticate('Biyometrik kilidi etkinleştir');
      if (!ok) {
        setSnack('Doğrulama başarısız.');
        return;
      }
      await setSetting('biometric_lock', true);
      setSnack('Biyometrik kilit açıldı.');
    } else {
      const ok = await authenticate('Biyometrik kilidi kapat');
      if (!ok) {
        setSnack('Doğrulama başarısız.');
        return;
      }
      await setSetting('biometric_lock', false);
      setSnack('Biyometrik kilit kapatıldı.');
    }
  }

  async function saveBudget() {
    const n = parseFloat(budget.replace(',', '.'));
    if (budget.trim() === '') {
      await setSetting('monthly_budget_try', 0);
      setSnack('Bütçe limiti kaldırıldı.');
    } else if (Number.isFinite(n) && n >= 0) {
      await setSetting('monthly_budget_try', n);
      setSnack(n === 0 ? 'Bütçe limiti kaldırıldı.' : 'Bütçe kaydedildi.');
    } else {
      setSnack('Geçerli bir tutar gir.');
    }
  }

  async function applyOffsets(offsets: number[]) {
    const sorted = [...new Set(offsets.filter((n) => Number.isFinite(n) && n >= 0 && n <= 60))]
      .sort((a, b) => a - b);
    await setSetting('reminder_offsets', sorted);
    if (settings.notifications_enabled) {
      await rescheduleAll(items, { ...settings, reminder_offsets: sorted });
    }
  }

  async function toggleOffset(offset: number) {
    const has = settings.reminder_offsets.includes(offset);
    const next = has
      ? settings.reminder_offsets.filter((n) => n !== offset)
      : [...settings.reminder_offsets, offset];
    await applyOffsets(next);
  }

  async function addCustomOffset() {
    const n = parseInt(customOffset, 10);
    if (!Number.isFinite(n) || n < 0 || n > 60) {
      setSnack('0 ile 60 arasında bir gün gir.');
      return;
    }
    setCustomOffset('');
    await applyOffsets([...settings.reminder_offsets, n]);
  }

  async function toggleNotifications(enabled: boolean) {
    await setSetting('notifications_enabled', enabled);
    if (enabled) {
      const ok = await ensurePermission();
      if (!ok) {
        setSnack('Bildirim izni reddedildi.');
        await setSetting('notifications_enabled', false);
        return;
      }
      await rescheduleAll(items, { ...settings, notifications_enabled: true });
    } else {
      await rescheduleAll(items, { ...settings, notifications_enabled: false });
    }
  }

  async function saveRates() {
    const u = parseFloat(usd.replace(',', '.'));
    const e = parseFloat(eur.replace(',', '.'));
    if (Number.isFinite(u) && u > 0) await setSetting('usd_to_try', u);
    if (Number.isFinite(e) && e > 0) await setSetting('eur_to_try', e);
    setSnack('Kurlar kaydedildi.');
  }

  async function autoFetchRates() {
    setFetchingRates(true);
    try {
      const rates = await fetchRates();
      await setSetting('usd_to_try', rates.usdToTry);
      await setSetting('eur_to_try', rates.eurToTry);
      await setSetting('rates_updated_at', rates.date);
      setUsd(String(rates.usdToTry));
      setEur(String(rates.eurToTry));
      setSnack(`Kurlar güncellendi (${rates.date}).`);
    } catch (e: any) {
      setSnack(`Kur alınamadı: ${e?.message ?? 'bilinmeyen hata'}`);
    } finally {
      setFetchingRates(false);
    }
  }

  async function onExport() {
    try {
      await exportToFile();
      setSnack('Yedek paylaşıldı.');
    } catch (e: any) {
      setSnack(e?.message ?? 'Yedek alınamadı.');
    }
  }

  async function onImport() {
    setConfirmImport(false);
    const result = await importFromFile();
    if (result.ok) {
      await refresh();
      await rescheduleAll(useSubscriptions.getState().items, settings);
      setSnack(`${result.count} abonelik içe aktarıldı.`);
    } else if (result.reason !== 'iptal') {
      setSnack(`Hata: ${result.reason}`);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={styles.scroll}
    >
      <Card>
        <Card.Title title="Görünüm" />
        <Card.Content style={{ gap: 12 }}>
          <Text variant="bodyMedium">Tema</Text>
          <SegmentedButtons
            value={settings.theme_mode}
            onValueChange={(v) => setSetting('theme_mode', v as ThemeMode)}
            buttons={[
              { value: 'system', label: 'Sistem', icon: 'theme-light-dark' },
              { value: 'light', label: 'Açık', icon: 'white-balance-sunny' },
              { value: 'dark', label: 'Koyu', icon: 'weather-night' },
            ]}
          />

          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text variant="bodyLarge">Yıllıkları aylığa dahil et</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Ana ekrandaki "bu ay" toplamı için varsayılan.
              </Text>
            </View>
            <Switch
              value={settings.include_yearly_in_monthly}
              onValueChange={(v) => setSetting('include_yearly_in_monthly', v)}
            />
          </View>
        </Card.Content>
      </Card>

      <Card>
        <Card.Title title="Bildirimler" />
        <Card.Content style={{ gap: 12 }}>
          <View style={styles.toggleRow}>
            <Text variant="bodyLarge" style={{ flex: 1 }}>Hatırlatıcılar</Text>
            <Switch value={settings.notifications_enabled} onValueChange={toggleNotifications} />
          </View>

          {settings.notifications_enabled && (
            <>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Ödeme gününden kaç gün önce hatırlatılsın? (Birden fazla seçebilirsin)
              </Text>
              <View style={styles.chipWrap}>
                {PRESET_OFFSETS.map((n) => (
                  <Chip
                    key={n}
                    selected={settings.reminder_offsets.includes(n)}
                    onPress={() => toggleOffset(n)}
                  >
                    {n === 0 ? 'Aynı gün' : `${n} gün önce`}
                  </Chip>
                ))}
                {settings.reminder_offsets
                  .filter((n) => !PRESET_OFFSETS.includes(n))
                  .map((n) => (
                    <Chip
                      key={`custom-${n}`}
                      selected
                      onClose={() => toggleOffset(n)}
                    >
                      {`${n} gün önce`}
                    </Chip>
                  ))}
              </View>
              <View style={styles.row}>
                <TextInput
                  label="Özel gün ekle"
                  value={customOffset}
                  onChangeText={setCustomOffset}
                  mode="outlined"
                  keyboardType="number-pad"
                  style={{ flex: 1 }}
                  dense
                />
                <IconButton icon="plus" mode="contained" onPress={addCustomOffset} />
              </View>
            </>
          )}
        </Card.Content>
      </Card>

      <Card>
        <Card.Title title="Para birimi kurları" />
        <Card.Content style={{ gap: 8 }}>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Yabancı para abonelikleri TRY'ye çevirmek için kullanılır.
          </Text>
          {settings.rates_updated_at && (
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Son güncelleme: {format(parseISO(settings.rates_updated_at), 'd MMMM yyyy', { locale: trLocale })}
            </Text>
          )}
          <Button
            mode="contained"
            icon="cloud-download"
            onPress={autoFetchRates}
            loading={fetchingRates}
            disabled={fetchingRates}
          >
            Güncel kurları çek (ECB)
          </Button>
          <TextInput
            label="1 USD = ? TRY"
            value={usd}
            onChangeText={setUsd}
            mode="outlined"
            keyboardType="decimal-pad"
          />
          <TextInput
            label="1 EUR = ? TRY"
            value={eur}
            onChangeText={setEur}
            mode="outlined"
            keyboardType="decimal-pad"
          />
          <Button mode="contained-tonal" onPress={saveRates}>Elle girilen kurları kaydet</Button>
        </Card.Content>
      </Card>

      <Card>
        <Card.Title title="Aylık bütçe" />
        <Card.Content style={{ gap: 8 }}>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Aylık toplamın bu sınırı aşarsa Özet ekranında uyarı gösterilir. Boş bırak veya 0 yaz: limit yok.
          </Text>
          <TextInput
            label="Aylık limit (₺)"
            value={budget}
            onChangeText={setBudget}
            mode="outlined"
            keyboardType="decimal-pad"
            placeholder="Örn. 1500"
          />
          <Button mode="contained-tonal" onPress={saveBudget}>Bütçeyi kaydet</Button>
        </Card.Content>
      </Card>

      <Card>
        <Card.Title title="Güvenlik" />
        <Card.Content>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text variant="bodyLarge">Biyometrik kilit</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Uygulama açılışında parmak izi / yüz tanıma iste.
              </Text>
            </View>
            <Switch value={settings.biometric_lock} onValueChange={toggleBiometric} />
          </View>
        </Card.Content>
      </Card>

      <Card>
        <Card.Title title="Yedek" />
        <Card.Content style={{ gap: 8 }}>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Tüm verilerini JSON dosyası olarak dışa aktarabilir veya geri yükleyebilirsin.
          </Text>
          <Button mode="contained-tonal" icon="export" onPress={onExport}>
            JSON olarak dışa aktar
          </Button>
          <Button mode="outlined" icon="import" onPress={() => setConfirmImport(true)}>
            JSON'dan içe aktar
          </Button>
        </Card.Content>
      </Card>

      <Portal>
        <Dialog visible={confirmImport} onDismiss={() => setConfirmImport(false)}>
          <Dialog.Title>Mevcut veriler silinsin mi?</Dialog.Title>
          <Dialog.Content>
            <Text>İçe aktarma mevcut tüm abonelik ve ayarlarını dosyadakilerle değiştirir.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmImport(false)}>Vazgeç</Button>
            <Button onPress={onImport}>Devam et</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={!!snack} onDismiss={() => setSnack(null)} duration={3000}>
        {snack ?? ''}
      </Snackbar>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 12 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
