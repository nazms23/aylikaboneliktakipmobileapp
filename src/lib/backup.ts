import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { exportAll, importAll } from '../db/repository';

export async function exportToFile(): Promise<string> {
  const data = await exportAll();
  const json = JSON.stringify(data, null, 2);
  const filename = `aboneliktakip-${new Date().toISOString().slice(0, 10)}.json`;
  const uri = `${FileSystem.cacheDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, json, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/json',
      dialogTitle: 'Yedeği paylaş',
      UTI: 'public.json',
    });
  }
  return uri;
}

export async function importFromFile(): Promise<{ ok: true; count: number } | { ok: false; reason: string }> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return { ok: false, reason: 'iptal' };
  const asset = result.assets?.[0];
  if (!asset) return { ok: false, reason: 'dosya alınamadı' };
  try {
    const content = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed.subscriptions)) {
      return { ok: false, reason: 'geçersiz dosya' };
    }
    await importAll(parsed);
    return { ok: true, count: parsed.subscriptions.length };
  } catch (e: any) {
    return { ok: false, reason: e?.message ?? 'okunamadı' };
  }
}
