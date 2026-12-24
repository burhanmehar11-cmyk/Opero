import { useEffect } from 'react';
import { Dimensions, Platform } from 'react-native';

import { isPhoneSized } from '@/theme/size-class';

/**
 * Phones stay portrait; foldables and tablets may rotate (app.json allows both, D-046).
 * Decided from the physical screen, so split-screen windows don't change it, and again
 * whenever the screen changes (a foldable opened or closed).
 */
export function useOrientationPolicy(): void {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let cancelled = false;
    const apply = async () => {
      try {
        const SO = await import('expo-screen-orientation');
        if (cancelled) return;
        const { width, height } = Dimensions.get('screen');
        if (isPhoneSized(width, height)) await SO.lockAsync(SO.OrientationLock.PORTRAIT_UP);
        else await SO.unlockAsync();
      } catch {
        // Builds without the module keep the orientation from app.json.
      }
    };
    apply();
    const sub = Dimensions.addEventListener('change', apply);
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);
}
