/**
 * Ledger primitives: rows with dates and right-aligned amounts, grouped on clean white cards
 * (ListGroup, D-042) so related things sit together and scan easily.
 */
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { ColorRoles } from '@/theme/colors';
import { brandColors } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';
import { radius, space, touchTarget } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { Text } from './text';

/** Tinted icon tile colors. Each pairing is contrast-tested in colors.test.ts. */
export type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
const TONES: Record<Tone, [keyof ColorRoles, keyof ColorRoles]> = {
  primary: ['primarySoft', 'onPrimarySoft'],
  success: ['successSoft', 'success'],
  warning: ['warningSoft', 'warning'],
  danger: ['dangerSoft', 'danger'],
  info: ['infoSoft', 'info'],
  neutral: ['surfaceSunken', 'textMuted'],
};

/** Rounded, tinted square holding an icon — gives lists and settings a quick visual index. */
export function IconTile({ name, tone = 'primary', size = 34 }: { name: IconName; tone?: Tone; size?: number }) {
  const { colors } = useTheme();
  const [bg, fg] = TONES[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: colors[bg], alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={Math.round(size * 0.53)} color={fg} />
    </View>
  );
}

/** Overline · 34pt title · optional subtitle. The screen's one heading. */
export function PageHeader({ overline, title, subtitle, right }: { overline?: string | null; title: string; subtitle?: string | null; right?: ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      {overline ? <Text variant="overline" color="textMuted">{overline}</Text> : null}
      <View style={styles.titleRow}>
        <Text variant="hero" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
        {right}
      </View>
      {subtitle ? <Text variant="body" color="textMuted">{subtitle}</Text> : null}
    </View>
  );
}

export function SectionTitle({ title, action, onAction, actionLabel }: { title: string; action?: string; onAction?: () => void; actionLabel?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" accessibilityLabel={actionLabel ?? action} onPress={onAction} hitSlop={12}>
          <Text variant="subheading" color="primary">{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A dated record: title, meta line, right-aligned figure, full-width rule beneath. */
export function LedgerRow({ title, meta, value, valueMeta, valueColor, onPress, chevron, icon, tone = 'primary', divider = true, accessibilityLabel }: {
  title: string; meta?: string | null; value?: string | null; valueMeta?: string | null; valueColor?: keyof ColorRoles; onPress?: () => void;
  chevron?: boolean; icon?: IconName; tone?: Tone; divider?: boolean; accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const body = (
    <View style={[styles.row, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
      {icon ? <IconTile name={icon} tone={tone} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={2}>{title}</Text>
        {meta ? <Text variant="callout" color="textMuted" numberOfLines={2}>{meta}</Text> : null}
      </View>
      {value || valueMeta ? (
        <View style={{ alignItems: 'flex-end', gap: 2, maxWidth: '45%' }}>
          {value ? <Text variant="callout" color={valueColor ?? 'text'} tabular style={{ fontWeight: '600' }}>{value}</Text> : null}
          {valueMeta ? <Text variant="caption" color="textMuted">{valueMeta}</Text> : null}
        </View>
      ) : null}
      {onPress && chevron !== false ? <Icon name="chevron-forward" size={16} color="textMuted" /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, meta, value, valueMeta].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => pressed && { opacity: 0.6 }}
    >
      {body}
    </Pressable>
  );
}

/** Label left, figure right. */
export function SummaryRow({ label, value, strong, color, hint }: { label: string; value: string; strong?: boolean; color?: keyof ColorRoles; hint?: string }) {
  return (
    <View style={styles.summary} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={{ flex: 1 }}>
        <Text variant={strong ? 'heading' : 'callout'} color={strong ? 'text' : 'textMuted'}>{label}</Text>
        {hint ? <Text variant="caption" color="textMuted">{hint}</Text> : null}
      </View>
      <Text variant={strong ? 'title' : 'callout'} color={color ?? 'text'} tabular style={!strong && { fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

export function Rule() {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.border }} />;
}

/** Deep card for the one figure or commitment that matters most on a screen. */
export function HeroCard({ overline, title, meta, onPress, accessibilityLabel, children, style }: {
  overline: string; title: string; meta?: string | null; onPress?: () => void; accessibilityLabel?: string; children?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const content = (
    <LinearGradient colors={[colors.hero, colors.heroGlow]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { borderColor: colors.heroBorder }, style]}>
      {/* Soft brand rings — decoration only. */}
      <View pointerEvents="none" style={[styles.ring, { borderColor: colors.onHero }]} />
      <View pointerEvents="none" style={[styles.ring, styles.ringSmall, { borderColor: colors.onHero }]} />
      <Text variant="overline" color="onHeroMuted">{overline}</Text>
      <Text variant="title" color="onHero" tabular>{title}</Text>
      {meta ? <Text variant="callout" color="onHeroMuted">{meta}</Text> : null}
      {children}
    </LinearGradient>
  );
  if (!onPress) return <View accessible accessibilityLabel={accessibilityLabel ?? `${overline}: ${title}. ${meta ?? ''}`}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? `${overline}: ${title}. ${meta ?? ''}`} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.9 }}>
      {content}
    </Pressable>
  );
}

/** Calm tinted note for reassurance ("Your work is saved on this device…"). */
export function InfoNote({ children, icon }: { children: ReactNode; icon?: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: colors.primarySoft }]}>
      {icon ? <Icon name={icon} size={18} color="onPrimarySoft" /> : null}
      <Text variant="callout" color="onPrimarySoft" style={{ flex: 1 }}>{children}</Text>
    </View>
  );
}

export function Avatar({ name, size = 52 }: { name: string; size?: number }) {
  const { colors } = useTheme();
  const initials = name.replace(/^Sample · /, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  return (
    <View style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text variant="heading" color="onPrimarySoft">{initials || '·'}</Text>
    </View>
  );
}

/** Radio-style option (plan periods, choices). */
export function RadioOption({ label, detail, selected, onPress, disabled }: { label: string; detail?: string; selected: boolean; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled: !!disabled }}
      accessibilityLabel={`${label}${detail ? `, ${detail}` : ''}`}
      onPress={onPress}
      disabled={disabled}
      style={[styles.radio, { borderColor: selected ? colors.primary : colors.borderStrong, borderWidth: selected ? 2 : 1, backgroundColor: selected ? colors.primarySoft : colors.surface, opacity: disabled ? 0.55 : 1 }]}
    >
      <View style={[styles.radioDot, { borderColor: selected ? colors.primary : colors.borderStrong }]}>
        {selected ? <View style={[styles.radioInner, { backgroundColor: colors.primary }]} /> : null}
      </View>
      <Text variant="bodyStrong" style={{ flex: 1 }}>{label}</Text>
      {detail ? <Text variant="bodyStrong" tabular>{detail}</Text> : null}
    </Pressable>
  );
}

/** Text link with chevron ("View linked quote Q-0012 ›"). */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={10} style={styles.link}>
      <Text variant="subheading" color="primary">{label}</Text>
      <Icon name="chevron-forward" size={14} color="primary" />
    </Pressable>
  );
}

/** Header bar text action ("Search", "Edit", "Preview"). */
export function HeaderAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text variant="bodyStrong" color="primary">{label}</Text>
    </Pressable>
  );
}

/**
 * A titled white card holding related rows (D-042). Pass divider={false} to the last row.
 */
export function ListGroup({ title, footer, children, style }: { title?: string; footer?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, dark } = useTheme();
  return (
    <View style={[{ gap: space.sm }, style]}>
      {title ? <Text variant="overline" color="textMuted" accessibilityRole="header" style={{ paddingHorizontal: space.xs }}>{title}</Text> : null}
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }, !dark && styles.groupLift]}>{children}</View>
      {footer ? <Text variant="caption" color="textMuted" style={{ paddingHorizontal: space.xs }}>{footer}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg },
  groupLift: { shadowColor: brandColors.ink, shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touchTarget + 12, paddingVertical: space.md },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 32 },
  hero: { borderRadius: radius.xl, padding: space.xl, gap: space.xs, borderWidth: 1, overflow: 'hidden' },
  ring: { position: 'absolute', width: 180, height: 180, borderRadius: 90, borderWidth: 26, opacity: 0.06, right: -60, top: -70 },
  ringSmall: { width: 90, height: 90, borderRadius: 45, borderWidth: 14, right: 40, top: 70, opacity: 0.05 },
  note: { flexDirection: 'row', gap: space.sm, padding: space.lg, borderRadius: radius.md, alignItems: 'flex-start' },
  radio: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.lg, borderRadius: radius.md },
  radioDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioInner: { width: 10, height: 10, borderRadius: 5 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 36, alignSelf: 'flex-start' },
});
