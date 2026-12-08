import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Animated, Platform, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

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
  /** Icon after the label (e.g. "Continue →"). */
  trailingIcon?: IconName;
  loading?: boolean;
  fullWidth?: boolean;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Buttons (D-042). Primary and accent are filled with a soft top-lit gradient and a coloured
 * lift; secondary is a white surface with a hairline; link is text only. One filled button
 * per screen.
 */
export function Button({ title, variant = 'primary', size = 'md', icon, trailingIcon, loading, disabled, fullWidth, haptic = true, onPress, onPressIn, onPressOut, style, ...rest }: ButtonProps) {
  const { colors, dark } = useTheme();
  const palette = {
    primary: { bg: colors.primary, top: colors.primaryHighlight, fg: 'onPrimary' as const, border: colors.primary },
    accent: { bg: colors.accent, top: colors.accentHighlight, fg: 'onAccent' as const, border: colors.accent },
    secondary: { bg: colors.surface, fg: 'text' as const, border: colors.border },
    ghost: { bg: 'transparent', fg: 'primary' as const, border: 'transparent' },
    danger: { bg: colors.dangerSoft, fg: 'danger' as const, border: colors.dangerSoft },
    // Text-only secondary action under a primary button ("Save draft", "Keep draft").
    link: { bg: 'transparent', fg: 'primary' as const, border: 'transparent' },
    // For use on brand-coloured (navy) surfaces in either theme.
    inverse: { bg: 'rgba(255,255,255,0.12)', fg: 'text' as const, border: 'rgba(255,255,255,0.24)', raw: brandColors.paper },
  }[variant] as { bg: string; top?: string; fg: 'onPrimary' | 'onAccent' | 'text' | 'primary' | 'danger'; border: string; raw?: string };
  const fgColor = palette.raw ?? colors[palette.fg];
  const height = size === 'lg' ? 56 : size === 'sm' ? 40 : touchTarget;
  const isDisabled = disabled || loading;
  const filled = !!palette.top;
  const press = usePressScale(variant === 'link' ? 1 : 0.97);
  const lift: ViewStyle | undefined = filled && !isDisabled
    ? Platform.select<ViewStyle>({
        ios: { shadowColor: palette.bg, shadowOpacity: dark ? 0.25 : 0.32, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
        default: { elevation: 3 },
      })
    : variant === 'secondary' && !dark
      ? Platform.select<ViewStyle>({ ios: { shadowColor: brandColors.ink, shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } }, default: { elevation: 1 } })
      : undefined;
  const r = size === 'sm' ? radius.md : 14;
  return (
    <Animated.View style={[{ transform: [{ scale: press.scale }], alignSelf: fullWidth ? 'stretch' : undefined, flex: (StyleSheet.flatten(style)?.flex as number | undefined), borderRadius: r }, lift]}>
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
          borderRadius: r,
          minHeight: height,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: isDisabled ? 0.5 : pressed ? 0.88 : 1,
          paddingHorizontal: size === 'sm' ? space.md : space.xl,
          alignSelf: fullWidth ? 'stretch' : 'auto',
        },
        style,
      ]}
      {...rest}
    >
      {filled ? <LinearGradient colors={[palette.top!, palette.bg]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: r - 1 }]} /> : null}
      {loading ? (
        <ActivityIndicator color={fgColor} />
      ) : (
        <View style={styles.row}>
          {icon && <Icon name={icon} size={size === 'sm' ? 16 : 19} color={palette.fg} rawColor={palette.raw} />}
          <Text variant={size === 'sm' ? 'subheading' : variant === 'link' ? 'subheading' : 'bodyStrong'} color={palette.fg} style={palette.raw ? { color: palette.raw } : undefined} numberOfLines={1}>
            {title}
          </Text>
          {trailingIcon && <Icon name={trailingIcon} size={size === 'sm' ? 16 : 18} color={palette.fg} rawColor={palette.raw} />}
        </View>
      )}
    </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
