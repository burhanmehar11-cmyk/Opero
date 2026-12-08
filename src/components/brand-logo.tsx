import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import type { SendTarget } from '@/features/send/targets';
import { BRAND_COLORS } from '@/theme/brands';

/**
 * The logo of the app a document is handed to, on that app's own colour. Logos identify where
 * the PDF goes; Opero isn't affiliated with these apps.
 */
export function BrandLogo({ target, size = 40 }: { target: SendTarget; size?: number }) {
  const glyph = Math.round(size * 0.56);
  const tile = (bg: string, child: React.ReactNode, light = false) => (
    <View
      style={[styles.tile, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: bg }, light && { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: BRAND_COLORS.lightTileBorder }]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {child}
    </View>
  );
  switch (target) {
    case 'whatsapp':
      return tile(BRAND_COLORS.whatsapp, <FontAwesome6 name="whatsapp" size={glyph} color={BRAND_COLORS.onBrand} />);
    case 'whatsapp_business':
      return tile(
        BRAND_COLORS.whatsappBusiness,
        <>
          <FontAwesome6 name="whatsapp" size={glyph} color={BRAND_COLORS.onBrand} />
          <View style={[styles.badge, { backgroundColor: BRAND_COLORS.onBrand, borderColor: BRAND_COLORS.whatsappBusiness }]}>
            <MaterialCommunityIcons name="alpha-b" size={Math.round(size * 0.3)} color={BRAND_COLORS.whatsappBusiness} />
          </View>
        </>,
      );
    case 'email': {
      // Gmail with Outlook tucked in the corner: the email row opens whichever mail app you use.
      const mini = Math.round(size * 0.5);
      return tile(
        BRAND_COLORS.lightTile,
        <>
          <MaterialCommunityIcons name="gmail" size={glyph} color={BRAND_COLORS.gmail} style={{ marginRight: size * 0.14, marginBottom: size * 0.14 }} />
          <View style={[styles.mini, { width: mini, height: mini, borderRadius: mini * 0.28, backgroundColor: BRAND_COLORS.outlook, borderColor: BRAND_COLORS.onBrand }]}>
            <MaterialCommunityIcons name="microsoft-outlook" size={Math.round(mini * 0.66)} color={BRAND_COLORS.onBrand} />
          </View>
        </>,
        true,
      );
    }
    case 'telegram':
      return tile(BRAND_COLORS.lightTile, <FontAwesome6 name="telegram" size={Math.round(size * 0.78)} color={BRAND_COLORS.telegram} />, true);
    case 'sms':
      return tile(BRAND_COLORS.messages, <MaterialCommunityIcons name="message-text" size={glyph} color={BRAND_COLORS.onBrand} />);
    case 'more':
      return tile(BRAND_COLORS.lightTile, <FontAwesome6 name="slack" size={glyph} color={BRAND_COLORS.slack} />, true);
  }
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', right: -3, bottom: -3, borderRadius: 999, borderWidth: 1.5, overflow: 'hidden' },
  mini: { position: 'absolute', right: -4, bottom: -4, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
});
