import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme-provider';
import { fonts, radius, space, touchTarget } from '@/theme/tokens';

import { Icon } from './icon';
import { Text } from './text';

export interface Option<T extends string> {
  value: T;
  label: string;
  description?: string | null;
}

interface Props<T extends string> {
  visible: boolean;
  title: string;
  options: Option<T>[];
  selected?: T | null;
  searchable?: boolean;
  onSelect: (value: T) => void;
  onClose: () => void;
  footerAction?: { label: string; onPress: () => void };
}

/** Searchable single-choice sheet (currencies, time zones, customers…). */
export function OptionSheet<T extends string>({ visible, title, options, selected, searchable, onSelect, onClose, footerAction }: Props<T>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? options.filter((o) => o.label.toLowerCase().includes(s) || o.value.toLowerCase().includes(s) || o.description?.toLowerCase().includes(s)) : options;
  }, [q, options]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} transparent={false}>
      <View style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          <Text variant="heading" accessibilityRole="header">{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12} style={styles.close}>
            <Icon name="close" size={24} color="textMuted" />
          </Pressable>
        </View>
        {searchable && (
          <View style={[styles.search, { backgroundColor: colors.surfaceSunken }]}>
            <Icon name="search" size={18} color="textSubtle" />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Search"
              placeholderTextColor={colors.textSubtle}
              style={[styles.searchInput, { color: colors.text }]}
              autoCorrect={false}
              accessibilityLabel={`Search ${title}`}
            />
          </View>
        )}
        {footerAction && (
          <Pressable accessibilityRole="button" onPress={footerAction.onPress} style={[styles.row, { borderBottomColor: colors.border }]}>
            <Icon name="add-circle" size={22} color="primary" />
            <Text variant="bodyStrong" color="primary">{footerAction.label}</Text>
          </Pressable>
        )}
        <FlatList
          data={filtered}
          keyExtractor={(o) => o.value}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={30}
          ListEmptyComponent={<Text variant="callout" color="textMuted" style={{ padding: space.lg }}>No matches</Text>}
          renderItem={({ item }) => {
            const active = item.value === selected;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  onSelect(item.value);
                  setQ('');
                  onClose();
                }}
                style={({ pressed }) => [styles.row, { borderBottomColor: colors.border }, pressed && { backgroundColor: colors.surfaceSunken }]}
              >
                <View style={{ flex: 1 }}>
                  <Text variant="body">{item.label}</Text>
                  {item.description ? <Text variant="caption" color="textMuted">{item.description}</Text> : null}
                </View>
                {active && <Icon name="checkmark" size={20} color="primary" />}
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

/** A tappable field that opens an OptionSheet. */
export function SelectField<T extends string>({ label, value, placeholder = 'Choose', options, onChange, searchable, hint, footerAction }: {
  label: string; value: T | null | undefined; placeholder?: string; options: Option<T>[]; onChange: (v: T) => void; searchable?: boolean; hint?: string;
  footerAction?: { label: string; onPress: () => void };
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={{ gap: space.xs + 2 }}>
      <Text variant="subheading">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? placeholder}`}
        accessibilityHint="Opens a list of choices"
        onPress={() => setOpen(true)}
        style={[styles.select, { borderColor: colors.borderStrong, backgroundColor: colors.surface }]}
      >
        <Text variant="body" color={current ? 'text' : 'textSubtle'} style={{ flex: 1 }} numberOfLines={1}>{current?.label ?? placeholder}</Text>
        <Icon name="chevron-forward" size={18} color="textMuted" />
      </Pressable>
      {hint ? <Text variant="caption" color="textMuted">{hint}</Text> : null}
      <OptionSheet
        visible={open}
        title={label}
        options={options}
        selected={value ?? null}
        searchable={searchable}
        onSelect={onChange}
        onClose={() => setOpen(false)}
        footerAction={footerAction ? { label: footerAction.label, onPress: () => { setOpen(false); footerAction.onPress(); } } : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.lg },
  close: { width: touchTarget, height: touchTarget, alignItems: 'flex-end', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginHorizontal: space.lg, marginBottom: space.sm, paddingHorizontal: space.md, borderRadius: radius.md, minHeight: 44 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touchTarget + 4, paddingHorizontal: space.lg, borderBottomWidth: StyleSheet.hairlineWidth },
  select: { flexDirection: 'row', alignItems: 'center', minHeight: touchTarget, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.lg, gap: space.sm },
});
