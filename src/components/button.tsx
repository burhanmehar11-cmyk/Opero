import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Animated, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { brandColors } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';
import { radius, space, touchTarget } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { usePressScale } from './motion';
import { Text } from './text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent' | 'inverse' | 'link';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  title: string;
  variant?: ButtonVariant;
  size?: 'md' | 'lg' | 'sm';
  icon?: IconName;
  loading?: boolean;
  fullWidth?: boolean;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ title, variant = 'primary', size = 'md', icon, loading, disabled, fullWidth, haptic = true, onPress, onPressIn, onPressOut, style, ...rest }: ButtonProps) {
  const { colors } = useTheme();
  const palette = {
    primary: { bg: colors.primary, fg: 'onPrimary' as const, border: colors.primary },
    accent: { bg: colors.accent, fg: 'onAccent' as const, border: colors.accent },
    secondary: { bg: colors.surface, fg: 'text' as const, border: colors.borderStrong },
    ghost: { bg: 'transparent', fg: 'primary' as const, border: 'transparent' },
    danger: { bg: colors.dangerSoft, fg: 'danger' as const, border: colors.dangerSoft },
    // Text-only secondary action under a primary button ("Save draft", "Keep draft").
    link: { bg: 'transparent', fg: 'primary' as const, border: 'transparent' },
    // For use on brand-colored (dark spruce) surfaces in either theme.
    inverse: { bg: 'rgba(247,245,240,0.10)', fg: 'text' as const, border: 'rgba(247,245,240,0.22)', raw: brandColors.paper },
  }[variant] as { bg: string; fg: 'onPrimary' | 'onAccent' | 'text' | 'primary' | 'danger'; border: string; raw?: string };
  const fgColor = palette.raw ?? colors[palette.fg];
  const height = size === 'lg' ? 54 : size === 'sm' ? 40 : touchTarget;
  const isDisabled = disabled || loading;
  const press = usePressScale(variant === 'link' ? 1 : 0.97);
  return (
    <Animated.View style={{ transform: [{ scale: press.scale }], alignSelf: fullWidth ? 'stretch' : undefined, flex: (StyleSheet.flatten(style)?.flex as number | undefined) }}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      hitSlop={size === 'sm' ? 4 : 0}
      onPressIn={(e) => {
        press.pressIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.pressOut();
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic && (variant === 'primary' || variant === 'accent')) Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: height,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: isDisabled ? 0.5 : pressed ? 0.82 : 1,
          paddingHorizontal: size === 'sm' ? space.md : space.xl,
          alignSelf: fullWidth ? 'stretch' : 'auto',
        },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={fgColor} />
      ) : (
        <View style={styles.row}>
          {icon && <Icon name={icon} size={size === 'sm' ? 16 : 19} color={palette.fg} rawColor={palette.raw} />}
          <Text variant={size === 'sm' ? 'subheading' : variant === 'link' ? 'subheading' : 'bodyStrong'} color={palette.fg} style={palette.raw ? { color: palette.raw } : undefined} numberOfLines={1}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
