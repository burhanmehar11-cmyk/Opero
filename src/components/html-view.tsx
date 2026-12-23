import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

export interface HtmlViewProps {
  html: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel: string;
  /** Messages posted by the page with window.ReactNativeWebView.postMessage. */
  onMessage?: (data: string) => void;
  /** Our own generated pages only: scripts are needed for galleries, not for documents. */
  scripts?: boolean;
  scrollEnabled?: boolean;
}

/** Shows HTML that Opero generated itself (documents and template previews). */
export function HtmlView({ html, style, accessibilityLabel, onMessage, scripts = false, scrollEnabled = true }: HtmlViewProps) {
  return (
    <WebView
      originWhitelist={['about:blank', 'data:*', 'about:srcdoc']}
      source={{ html }}
      style={[styles.web, style]}
      javaScriptEnabled={scripts}
      setSupportMultipleWindows={false}
      scrollEnabled={scrollEnabled}
      overScrollMode="never"
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      onMessage={(e: WebViewMessageEvent) => onMessage?.(e.nativeEvent.data)}
      onShouldStartLoadWithRequest={(r) => r.url === 'about:blank' || r.url.startsWith('data:') || r.url === 'about:srcdoc'}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: 'transparent' } });
