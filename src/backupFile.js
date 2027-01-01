// "Save a backup file" and "Restore from a file": a plain JSON copy of the planner that
// the person keeps wherever they like (Files, Drive, email). It is not locked.
import { Platform } from 'react-native';
import { isValidIso, migrate, today } from './utils';

export function backupFileText(set, days) {
  return JSON.stringify({ app: 'plumo', kind: 'backup', v: 1, saved: today(), set, days }, null, 1);
}

// Returns { set, days } or throws an Error with a message to show.
export function readBackupFile(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch (e) {
    throw new Error('That file isn’t a Plumo backup.');
  }
  // Also accept the app's own saved blob ({set, days}) in case someone copied it.
  if (!j || typeof j !== 'object' || !j.set || typeof j.set !== 'object' || (j.app && j.app !== 'plumo')) {
    throw new Error('That file isn’t a Plumo backup.');
  }
  const days = {};
  if (j.days && typeof j.days === 'object') {
    Object.keys(j.days).forEach((k) => {
      if (isValidIso(k) && j.days[k] && typeof j.days[k] === 'object') days[k] = j.days[k];
    });
  }
  return { set: migrate(j.set), days, saved: typeof j.saved === 'string' ? j.saved : '' };
}

export async function saveBackupFile(set, days) {
  const name = `plumo-backup-${today()}.json`;
  const text = backupFileText(set, days);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const { File, Paths } = require('expo-file-system');
  const Sharing = require('expo-sharing');
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  await f.write(text);
  await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Save your Plumo backup', UTI: 'public.json' });
}

// Lets the person pick a file. Returns its text, or null if they cancelled.
export async function pickBackupFile() {
  const DocumentPicker = require('expo-document-picker');
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets || !r.assets.length) return null;
  const asset = r.assets[0];
  if (asset.file && asset.file.text) return asset.file.text();
  const { File } = require('expo-file-system');
  return new File(asset.uri).text();
}
