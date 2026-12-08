import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import type { SendTarget } from '@/features/send/targets';
import { BRAND_COLORS } from '@/theme/brands';
import { useTheme } from '@/theme/theme-provider';

import { Icon } from './icon';

/**
 * The logo of the app a document is handed to, on that app's own colour. Logos identify where
 * the PDF goes; Opero isn't affiliated with these apps.
 */
export function BrandLogo({ target, size = 40 }: { target: SendTarget; size?: number }) {
  const { colors } = useTheme();
  const glyph = Math.round(size * 0.56);
  const tile = (bg: string, child: React.ReactNode) => (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: bg }]} accessible={false} importantForAccessibility="no-hide-descendants">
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
    case 'email':
      return tile(BRAND_COLORS.gmail, <MaterialCommunityIcons name="gmail" size={glyph} color={BRAND_COLORS.onBrand} />);
    case 'telegram':
      return tile(BRAND_COLORS.telegram, <FontAwesome6 name="telegram" size={glyph} color={BRAND_COLORS.onBrand} />);
    case 'sms':
      return tile(colors.infoSoft, <Icon name="chatbubble-ellipses" size={glyph} color="info" />);
    case 'more':
      return tile(BRAND_COLORS.slack, <FontAwesome6 name="slack" size={glyph} color={BRAND_COLORS.onBrand} />);
  }
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', right: -3, bottom: -3, borderRadius: 999, borderWidth: 1.5, overflow: 'hidden' },
});
