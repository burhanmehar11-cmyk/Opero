import { createElement, useEffect } from 'react';
import { View } from 'react-native';

import type { HtmlViewProps } from './html-view';

/** Web build: an iframe. Pages post with window.ReactNativeWebView, shimmed below. */
export function HtmlView({ html, style, accessibilityLabel, onMessage, scripts = false }: HtmlViewProps) {
  useEffect(() => {
    if (!onMessage) return;
    const fn = (e: MessageEvent) => {
      if (e.data && typeof e.data === 'object' && 'operoHtmlView' in e.data) onMessage(String((e.data as { operoHtmlView: string }).operoHtmlView));
    };
    window.addEventListener('message', fn);
    return () => window.removeEventListener('message', fn);
  }, [onMessage]);
  const shim = `<script>window.ReactNativeWebView={postMessage:function(d){parent.postMessage({operoHtmlView:d},'*')}}</script>`;
  return (
    <View style={[{ flex: 1 }, style]}>
      {createElement('iframe', {
        srcDoc: scripts ? html.replace('<head>', `<head>${shim}`) : html,
        title: accessibilityLabel,
        sandbox: scripts ? 'allow-scripts' : '',
        style: { border: 0, width: '100%', height: '100%', background: 'transparent' },
      })}
    </View>
  );
}
