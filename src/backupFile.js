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
  if (j.app === 'plumo' && Number(j.v) > 1) throw new Error('This file is from a newer version of Plumo. Update the app, then open it.');
  const days = {};
  if (j.days && typeof j.days === 'object') {
    Object.keys(j.days).forEach((k) => {
      if (isValidIso(k) && j.days[k] && typeof j.days[k] === 'object') days[k] = j.days[k];
    });
  }
  return { set: migrate(j.set), days, saved: isValidIso(j.saved) ? j.saved : '' };
}

// The file is made in the app's temporary folder before it's shared, and it isn't locked: remove old ones
// when the app opens, and when someone signs out or deletes their account.
export function cleanBackupFiles() {
  if (Platform.OS === 'web') return;
  try {
    const { Paths } = require('expo-file-system');
    Paths.cache.list().forEach((f) => { if (/^plumo-backup-.*\.json$/.test(f.name)) f.delete(); });
  } catch (e) {}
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
  const copy = new File(asset.uri);
  const text = await copy.text();
  try { copy.delete(); } catch (e) {} // it was only a copy of the file they picked
  return text;
}
