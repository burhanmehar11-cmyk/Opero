import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { AppError } from '@/lib/errors';

/**
 * Lets the user pick or take a photo and keeps a copy in the app's own storage (backups and
 * PDFs read from there). Returns null when the user cancels.
 */
export async function pickImageToStore(opts: { folder: string; prefix: string; source?: 'library' | 'camera'; edit?: boolean }): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: opts.edit ?? false, quality: 0.8 };
  let r: ImagePicker.ImagePickerResult;
  if (opts.source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new AppError('validation', 'Camera access is off. Allow it in your phone’s settings to take a photo.');
    r = await ImagePicker.launchCameraAsync(options);
  } else {
    r = await ImagePicker.launchImageLibraryAsync(options);
  }
  const asset = r.canceled ? null : r.assets[0];
  if (!asset) return null;
  const dir = new Directory(Paths.document, opts.folder);
  if (!dir.exists) dir.create();
  const ext = asset.uri.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
  const dest = new File(dir, `${opts.prefix}-${Date.now()}.${ext}`);
  new File(asset.uri).copy(dest);
  return dest.uri;
}
