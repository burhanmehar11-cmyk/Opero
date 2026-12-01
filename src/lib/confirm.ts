import { Alert } from 'react-native';

import { errorMessage } from './errors';

/** Native confirmation dialog. Resolves true only when the user picks the action. */
export function confirm(opts: { title: string; message?: string; confirmLabel?: string; destructive?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      opts.title,
      opts.message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: opts.confirmLabel ?? 'Continue', style: opts.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export function showError(e: unknown, title = "Couldn't complete that") {
  Alert.alert(title, errorMessage(e));
}
