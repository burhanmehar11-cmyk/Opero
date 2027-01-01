import { Platform } from 'react-native';

import { choosePhotoSource } from '@/features/media/photo-source';
import { pickImageToStore } from '@/features/media/store-image';

/**
 * Asks camera or gallery, then keeps a copy of the logo in the app's own storage (PDFs and
 * backups read it from there). Resolves null when the user cancels. Callers save the
 * returned uri straight away, so a picked logo is never lost by leaving the screen.
 */
export async function chooseLogo(): Promise<string | null> {
  const source = await choosePhotoSource('Add your logo');
  if (!source) return null;
  // Android's cropper keeps any shape; iOS only crops square, which would cut wide logos.
  return pickImageToStore({ folder: 'branding', prefix: 'logo', source, edit: Platform.OS === 'android' });
}
