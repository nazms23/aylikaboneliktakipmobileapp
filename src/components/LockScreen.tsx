import React, { useEffect, useState } from 'react';
import { View, StyleSheet, AppState } from 'react-native';
import { Text, Button, useTheme } from 'react-native-paper';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { authenticate } from '../lib/biometric';

interface Props {
  onUnlock: () => void;
}

export function LockScreen({ onUnlock }: Props) {
  const theme = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [tryingAuto, setTryingAuto] = useState(true);

  async function tryAuth() {
    setError(null);
    const ok = await authenticate('AbonelikTakip kilidini aç');
    if (ok) onUnlock();
    else setError('Kilit açılamadı, tekrar dene.');
  }

  useEffect(() => {
    (async () => {
      await tryAuth();
      setTryingAuto(false);
    })();
    // Foreground'a dönüldüğünde tekrar dene (cancel basıldıysa)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !tryingAuto) {
        tryAuth();
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <MaterialIcons name="lock-outline" size={72} color={theme.colors.primary} />
      <Text variant="headlineSmall" style={{ marginTop: 24 }}>AbonelikTakip kilitli</Text>
      <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: 8, textAlign: 'center' }}>
        Devam etmek için kimliğini doğrula.
      </Text>
      {error && (
        <Text style={{ color: theme.colors.error, marginTop: 12 }}>{error}</Text>
      )}
      <Button mode="contained" icon="fingerprint" onPress={tryAuth} style={{ marginTop: 32 }}>
        Kilidi aç
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
});
