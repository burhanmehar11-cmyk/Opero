import { useState, type ComponentProps } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/theme/theme-provider';
import { fonts, radius, space, touchTarget } from '@/theme/tokens';

import { Text } from './text';

export interface TextFieldProps extends ComponentProps<typeof TextInput> {
  label: string;
  hint?: string;
  error?: string | null;
  optional?: boolean;
  prefix?: string;
}

/** Labelled text input. React 19: `ref` is forwarded as a regular prop via `rest`. */
export function TextField({ label, hint, error, optional, prefix, multiline, style, onFocus, onBlur, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.borderStrong;
  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <Text variant="subheading" color="text">{label}</Text>
        {optional && <Text variant="caption" color="textMuted">Optional</Text>}
      </View>
      <View style={[styles.field, { borderColor, backgroundColor: colors.surface }, multiline && styles.multiline]}>
        {prefix && <Text variant="body" color="textMuted" style={styles.prefix}>{prefix}</Text>}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={hint}
          placeholderTextColor={colors.textSubtle}
          selectionColor={colors.primary}
          multiline={multiline}
          maxFontSizeMultiplier={1.8}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, { color: colors.text }, multiline && styles.inputMultiline, style]}
          {...rest}
        />
      </View>
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite" accessibilityRole="alert">{error}</Text>
      ) : hint ? (
        <Text variant="caption" color="textMuted">{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs + 2 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, minHeight: touchTarget + 2, paddingHorizontal: space.lg },
  multiline: { alignItems: 'flex-start', paddingVertical: space.sm },
  prefix: { marginRight: space.xs },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 17, paddingVertical: space.sm },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
});
