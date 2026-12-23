import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Light feedback for taps on choices; never throws (web and some devices have none). */
export function haptic(kind: 'selection' | 'success' | 'light' = 'selection'): void {
  if (Platform.OS === 'web') return;
  const p =
    kind === 'success'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : kind === 'light'
        ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        : Haptics.selectionAsync();
  p.catch(() => {});
}
