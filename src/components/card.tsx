import { Pressable, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/theme-provider';
import { radius, shadow, space } from '@/theme/tokens';

export function Card({ style, padded = true, onPress, accessibilityLabel, children, ...rest }: ViewProps & { padded?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const { colors, dark } = useTheme();
  const base = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, shadow(dark), padded && styles.padded, style];
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return (
    <View style={base} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  padded: { padding: space.lg },
});
