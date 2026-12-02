/**
 * Native speech-to-text via expo-speech-recognition. The module is native code, so it is
 * only present in Opero development/production builds — not in Expo Go. Everything here
 * degrades to "unavailable" and capture falls back to typing.
 *
 * Privacy: we request on-device recognition when the device supports it. Otherwise the
 * OS speech service (Apple / Google) may process audio on its servers; the UI says so.
 * Opero never stores audio.
 */
type SpeechModule = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;

let mod: SpeechModule | null | undefined;

function load(): SpeechModule | null {
  if (mod !== undefined) return mod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = (require('expo-speech-recognition') as typeof import('expo-speech-recognition')).ExpoSpeechRecognitionModule ?? null;
  } catch {
    mod = null;
  }
  return mod;
}

export interface SpeechAvailability {
  available: boolean;
  onDevice: boolean;
  reason: string | null;
}

export function speechAvailability(): SpeechAvailability {
  const m = load();
  if (!m) return { available: false, onDevice: false, reason: 'Voice capture needs the Opero app build (it is not available in Expo Go). You can type instead.' };
  try {
    if (!m.isRecognitionAvailable()) return { available: false, onDevice: false, reason: 'Speech recognition is not available on this device. You can type instead.' };
    return { available: true, onDevice: m.supportsOnDeviceRecognition(), reason: null };
  } catch {
    return { available: false, onDevice: false, reason: 'Speech recognition is not available on this device.' };
  }
}

export interface SpeechSession {
  stop: () => void;
  abort: () => void;
}

export interface SpeechHandlers {
  /** Input level, roughly -2 (silence) … 10 (loud), ~10× per second. */
  onVolume?: (level: number) => void;
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

const ERROR_TEXT: Record<string, string> = {
  'not-allowed': 'Microphone or speech permission was denied. You can enable it in Settings, or type instead.',
  'no-speech': "Didn't catch that. Try again or type your request.",
  network: "The speech service couldn't be reached. Try again, or type instead.",
  'service-not-allowed': 'Speech recognition is turned off on this device.',
  'language-not-supported': "Your device's speech service doesn't support this language.",
  busy: 'The speech service is busy. Try again in a moment.',
};

export async function startListening(locale: string, h: SpeechHandlers): Promise<SpeechSession | null> {
  const m = load();
  if (!m) {
    h.onError(speechAvailability().reason ?? 'Voice is unavailable.');
    return null;
  }
  const perm = await m.requestPermissionsAsync();
  if (!perm.granted) {
    h.onError(ERROR_TEXT['not-allowed']!);
    return null;
  }
  const subs = [
    m.addListener('result', (e) => {
      const text = e.results[0]?.transcript ?? '';
      if (e.isFinal) h.onFinal(text);
      else h.onPartial(text);
    }),
    m.addListener('error', (e) => h.onError(ERROR_TEXT[e.error] ?? e.message ?? 'Voice capture failed.')),
    m.addListener('volumechange', (e) => h.onVolume?.(e.value)),
    m.addListener('end', () => {
      subs.forEach((s) => s.remove());
      h.onEnd();
    }),
  ];
  m.start({
    lang: locale,
    interimResults: true,
    continuous: false,
    requiresOnDeviceRecognition: m.supportsOnDeviceRecognition(),
    addsPunctuation: true,
    volumeChangeEventOptions: { enabled: true, intervalMillis: 100 },
  });
  return { stop: () => m.stop(), abort: () => m.abort() };
}
