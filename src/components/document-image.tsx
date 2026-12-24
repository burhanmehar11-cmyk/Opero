import { File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { HtmlView } from '@/components/html-view';
import { documentImageScript } from '@/features/documents/image-script';

interface Job {
  html: string;
  name: string;
  resolve: (uri: string) => void;
  reject: (e: Error) => void;
}

const safeName = (s: string) => s.replace(/[^\w.\- ]+/g, '').trim().replace(/\s+/g, '-') || 'document';

/**
 * Turns Opero's own document HTML into a PNG on the phone (no server, no extra native module):
 * a hidden WebView draws the page onto a canvas and hands back the image, saved in the cache.
 * Render `element` somewhere on the screen, then call `make`.
 */
export function useDocumentImage(): { element: ReactNode; make: (html: string, name: string) => Promise<string> } {
  const [job, setJob] = useState<Job | null>(null);
  const jobRef = useRef<Job | null>(null);

  const make = useCallback(
    (html: string, name: string) =>
      new Promise<string>((resolve, reject) => {
        const script = documentImageScript({ widthCss: 794, scale: 2 });
        const withScript = html.includes('</body>') ? html.replace('</body>', `<script>${script}</script></body>`) : `${html}<script>${script}</script>`;
        const next = { html: withScript, name, resolve, reject };
        jobRef.current = next;
        setJob(next);
      }),
    [],
  );

  useEffect(() => {
    if (!job) return;
    const t = setTimeout(() => {
      if (jobRef.current !== job) return;
      jobRef.current = null;
      setJob(null);
      job.reject(new Error('The image took too long to make. Try sending the PDF.'));
    }, 20_000);
    return () => clearTimeout(t);
  }, [job]);

  const onMessage = useCallback(async (raw: string) => {
    const current = jobRef.current;
    if (!current) return;
    jobRef.current = null;
    setJob(null);
    try {
      const m = JSON.parse(raw) as { ok: boolean; data?: string; error?: string };
      if (!m.ok || !m.data) throw new Error('Couldn’t draw the document as an image. Try sending the PDF.');
      const file = new File(Paths.cache, `${safeName(current.name)}-${Date.now()}.png`);
      file.create({ overwrite: true });
      await file.write(m.data, { encoding: 'base64' });
      current.resolve(file.uri);
    } catch (e) {
      current.reject(e instanceof Error ? e : new Error(String(e)));
    }
  }, []);

  const element = job ? (
    <View style={styles.hidden} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <HtmlView html={job.html} scripts onMessage={onMessage} accessibilityLabel="" scrollEnabled={false} />
    </View>
  ) : null;
  return { element, make };
}

const styles = StyleSheet.create({ hidden: { position: 'absolute', left: 0, top: 0, width: 240, height: 240, opacity: 0, zIndex: -1 } });
