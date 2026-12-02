import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { formatInstant, formatLocalDate, localDateToPickerDate, toLocalDate, type LocalDate } from '@/lib/dates';
import { useTheme } from '@/theme/theme-provider';
import { radius, space, touchTarget } from '@/theme/tokens';

import { Button } from './button';
import { Icon } from './icon';
import { Text } from './text';

interface Base {
  label: string;
  timezone: string;
  locale?: string;
  optional?: boolean;
  hint?: string;
  error?: string | null;
}

/**
 * Picks an instant (date + time). The picker shows device-local time; when the workspace
 * zone differs from the device zone, the hint shows the stored time in the workspace zone.
 */
export function DateTimeField({ label, value, onChange, timezone, locale = 'en-US', optional, hint, error, minimumDate }: Base & { value: string | null; onChange: (iso: string | null) => void; minimumDate?: Date }) {
  const display = value ? formatInstant(value, timezone, locale) : null;
  return (
    <PickerShell
      label={label}
      text={display}
      placeholder={optional ? 'None' : 'Choose date and time'}
      hint={hint}
      error={error}
      onClear={optional && value ? () => onChange(null) : undefined}
      mode="datetime"
      initial={value ? new Date(value) : nextHalfHour()}
      minimumDate={minimumDate}
      onPicked={(d) => onChange(d.toISOString())}
    />
  );
}

/** Picks a calendar date stored as YYYY-MM-DD (documents, payments). */
export function DateField({ label, value, onChange, timezone, locale = 'en-US', optional, hint, error }: Base & { value: LocalDate | null; onChange: (d: LocalDate | null) => void }) {
  return (
    <PickerShell
      label={label}
      text={value ? formatLocalDate(value, locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : null}
      placeholder={optional ? 'None' : 'Choose a date'}
      hint={hint}
      error={error}
      onClear={optional && value ? () => onChange(null) : undefined}
      mode="date"
      initial={value ? localDateToPickerDate(value, timezone) : new Date()}
      // Pickers return device-local midnight/noon; read the calendar date in device zone.
      onPicked={(d) => onChange(toLocalDate(d, Intl.DateTimeFormat().resolvedOptions().timeZone))}
    />
  );
}

function nextHalfHour() {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60);
  return d;
}

function PickerShell({ label, text, placeholder, hint, error, onClear, mode, initial, minimumDate, onPicked }: {
  label: string; text: string | null; placeholder: string; hint?: string; error?: string | null; onClear?: () => void;
  mode: 'date' | 'datetime'; initial: Date; minimumDate?: Date; onPicked: (d: Date) => void;
}) {
  const { colors, dark } = useTheme();
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState(initial);

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: initial,
        mode: 'date',
        minimumDate,
        onChange: (e: DateTimePickerEvent, date?: Date) => {
          if (e.type !== 'set' || !date) return;
          if (mode === 'date') return onPicked(date);
          DateTimePickerAndroid.open({
            value: date,
            mode: 'time',
            onChange: (e2: DateTimePickerEvent, time?: Date) => {
              if (e2.type !== 'set' || !time) return;
              const merged = new Date(date);
              merged.setHours(time.getHours(), time.getMinutes(), 0, 0);
              onPicked(merged);
            },
          });
        },
      });
    } else {
      setDraft(initial);
      setIosOpen(true);
    }
  };

  return (
    <View style={{ gap: space.xs + 2 }}>
      <Text variant="subheading">{label}</Text>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${text ?? placeholder}`}
          accessibilityHint="Opens a date picker"
          onPress={open}
          style={[styles.field, { borderColor: error ? colors.danger : colors.borderStrong, backgroundColor: colors.surface }]}
        >
          <Icon name={mode === 'date' ? 'calendar-outline' : 'time-outline'} size={18} color="textMuted" />
          <Text variant="body" color={text ? 'text' : 'textSubtle'} style={{ flex: 1 }}>{text ?? placeholder}</Text>
        </Pressable>
        {onClear && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} onPress={onClear} style={styles.clear} hitSlop={8}>
            <Icon name="close-circle" size={22} color="textSubtle" />
          </Pressable>
        )}
      </View>
      {error ? <Text variant="caption" color="danger">{error}</Text> : hint ? <Text variant="caption" color="textMuted">{hint}</Text> : null}
      {Platform.OS === 'ios' && (
        <Modal visible={iosOpen} transparent animationType="fade" onRequestClose={() => setIosOpen(false)}>
          <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setIosOpen(false)} accessibilityLabel="Dismiss" />
          <View style={[styles.iosSheet, { backgroundColor: colors.surfaceRaised }]}>
            <DateTimePicker
              value={draft}
              mode={mode}
              display="inline"
              minimumDate={minimumDate}
              themeVariant={dark ? 'dark' : 'light'}
              accentColor={colors.primary}
              onChange={(_e, d) => d && setDraft(d)}
            />
            <View style={styles.iosActions}>
              <Button title="Cancel" variant="secondary" onPress={() => setIosOpen(false)} style={{ flex: 1 }} />
              <Button title="Done" onPress={() => { setIosOpen(false); onPicked(draft); }} style={{ flex: 1 }} />
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: touchTarget + 2, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.lg },
  clear: { width: 36, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  backdrop: { ...StyleSheet.absoluteFill },
  iosSheet: { position: 'absolute', left: space.md, right: space.md, bottom: space.xxxl, borderRadius: radius.xl, padding: space.md, gap: space.md },
  iosActions: { flexDirection: 'row', gap: space.md },
});
