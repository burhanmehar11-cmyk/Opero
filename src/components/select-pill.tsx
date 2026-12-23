import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '@/components/icon';
import { OptionSheet, type Option } from '@/components/option-sheet';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

/** Compact dropdown for filter rows ("This month ▾"). */
export function SelectPill<T extends string>({ title, value, options, onChange, searchable }: { title: string; value: T; options: Option<T>[]; onChange: (v: T) => void; searchable?: boolean }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const label = options.find((o) => o.value === value)?.label ?? title;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${label}`}
        onPress={() => { haptic('selection'); setOpen(true); }}
        style={({ pressed }) => [styles.pill, { borderColor: colors.borderStrong, backgroundColor: colors.surface, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
      >
        <Text variant="subheading" numberOfLines={1} style={{ flexShrink: 1 }}>{label}</Text>
        <Icon name="chevron-down" size={14} color="textMuted" />
      </Pressable>
      <OptionSheet visible={open} title={title} options={options} selected={value} searchable={searchable} onSelect={(v) => { setOpen(false); onChange(v); }} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, maxWidth: 200 },
});
