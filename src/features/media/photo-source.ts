import { Alert, Platform } from 'react-native';

export type PhotoSource = 'camera' | 'library';

/**
 * Asks where a photo comes from: the camera or the gallery. Resolves null when cancelled.
 * The web build has no camera flow, so it goes straight to the file picker.
 */
export function choosePhotoSource(title = 'Add a photo'): Promise<PhotoSource | null> {
  if (Platform.OS === 'web') return Promise.resolve('library');
  return new Promise((resolve) => {
    Alert.alert(
      title,
      undefined,
      [
        { text: 'Take photo', onPress: () => resolve('camera') },
        { text: 'Choose from gallery', onPress: () => resolve('library') },
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}
