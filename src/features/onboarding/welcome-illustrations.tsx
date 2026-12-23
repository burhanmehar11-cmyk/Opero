import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { brandColors } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

/** The three welcome pages (D-047). Illustrations are clearly labelled examples, never user data. */
export const WELCOME_PAGES = [
  { key: 'capture', title: 'Say it once.\nQuote ready.', body: 'Type or say what you agreed. Opero drafts the quote, the customer and the follow-up. You check it, then confirm.' },
  { key: 'look', title: 'Look like a pro\non every PDF.', body: 'Pick a template, add your logo and signature, and stamp invoices PAID when the money is in.' },
  { key: 'paid', title: 'Send it.\nGet paid faster.', body: 'Send on WhatsApp or email from your own phone. Opero shows who owes you and drafts the reminder.' },
] as const;
export type WelcomeKind = (typeof WELCOME_PAGES)[number]['key'];

/** A hand-drawn style signature stroke for the example invoice. */
export const EXAMPLE_SIGNATURE = 'M4 30 C 14 6, 22 6, 20 26 S 30 40, 38 18 S 52 8, 50 26 C 49 34, 60 30, 66 20 S 80 14, 86 24';

function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const { colors, dark } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        !dark && Platform.select<ViewStyle>({ ios: { shadowColor: brandColors.ink, shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } }, default: { elevation: 4 } }),
        style,
      ]}
    >
      {children}
    </View>
  );
}

function Bar({ w, strong }: { w: number | `${number}%`; strong?: boolean }) {
  const { colors } = useTheme();
  return <View style={{ width: w, height: 6, borderRadius: 3, backgroundColor: strong ? colors.borderStrong : colors.border }} />;
}

export function WelcomeIllustration({ kind }: { kind: WelcomeKind }) {
  const { colors } = useTheme();
  if (kind === 'capture') {
    return (
      <View style={styles.wrap} accessible accessibilityLabel="Example: you say quote Sarah Malik 750 dollars for brand identity design and remind me Friday at 10. Opero prepares the quote and the follow-up.">
        <View style={[styles.bubble, { backgroundColor: colors.primary }]}>
          <Icon name="mic" size={16} color="onPrimary" />
          <Text variant="callout" color="onPrimary" style={styles.flex}>“Quote Sarah Malik USD 750 for brand identity design, remind me Friday at 10”</Text>
        </View>
        <Card>
          <Text variant="overline" color="textMuted">Example</Text>
          <View style={styles.row}>
            <Icon name="document-text-outline" size={20} color="primary" />
            <View style={styles.flex}>
              <Text variant="bodyStrong">Quote · Sarah Malik</Text>
              <Text variant="callout" color="textMuted">Brand identity design</Text>
            </View>
            <Text variant="bodyStrong" tabular>USD 750.00</Text>
          </View>
          <View style={[styles.row, styles.rule, { borderTopColor: colors.border }]}>
            <Icon name="alarm-outline" size={20} color="primary" />
            <View style={styles.flex}>
              <Text variant="bodyStrong">Follow up on the quote</Text>
              <Text variant="callout" color="textMuted">Friday · 10:00 AM</Text>
            </View>
          </View>
        </Card>
      </View>
    );
  }
  if (kind === 'look') {
    return (
      <View style={styles.wrap} accessible accessibilityLabel="Example invoice with a coloured header, a signature and a PAID stamp">
        <Card style={styles.paper}>
          <View style={[styles.band, { backgroundColor: colors.primary }]}>
            <Text variant="overline" color="onPrimary">Invoice</Text>
            <Text variant="caption" color="onPrimary">INV-0012</Text>
          </View>
          <View style={styles.lines}>
            <Bar w="55%" strong />
            <Bar w="40%" />
            <View style={styles.gap} />
            <View style={styles.lineRow}><Bar w="50%" /><Bar w="18%" /></View>
            <View style={styles.lineRow}><Bar w="42%" /><Bar w="18%" /></View>
            <View style={styles.lineRow}><Bar w="35%" /><Bar w="18%" /></View>
          </View>
          <View style={styles.paperFoot}>
            <Svg width={90} height={44} viewBox="0 0 90 44">
              <Path d={EXAMPLE_SIGNATURE} stroke={colors.text} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <View style={styles.total}>
              <Text variant="caption" color="textMuted">Total</Text>
              <Text variant="bodyStrong" tabular>USD 1,200.00</Text>
            </View>
          </View>
          <View style={[styles.stamp, { borderColor: colors.success }]}>
            <Text variant="subheading" color="success" style={styles.stampText}>PAID</Text>
          </View>
        </Card>
        <Text variant="caption" color="textMuted" align="center">Example</Text>
      </View>
    );
  }
  return (
    <View style={styles.wrap} accessible accessibilityLabel="Example: Northwind Studio owes USD 1,800, 13 days overdue, with a reminder ready to send on WhatsApp">
      <Card>
        <Text variant="overline" color="textMuted">Example · Get paid</Text>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text variant="bodyStrong">Northwind Studio</Text>
            <Text variant="callout" color="textMuted">INV-0004 · 13 days overdue</Text>
          </View>
          <Text variant="bodyStrong" color="danger" tabular>USD 1,800.00</Text>
        </View>
        <View style={[styles.row, styles.rule, { borderTopColor: colors.border }]}>
          <View style={[styles.chip, { backgroundColor: colors.successSoft }]}>
            <Icon name="logo-whatsapp" size={16} color="success" />
            <Text variant="callout" color="success">Reminder ready</Text>
          </View>
          <View style={styles.flex} />
          <Icon name="paper-plane-outline" size={18} color="primary" />
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { width: '100%', maxWidth: 380, gap: space.md },
  card: { borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  rule: { borderTopWidth: StyleSheet.hairlineWidth },
  bubble: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start', maxWidth: '92%', paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.lg, borderBottomLeftRadius: 4 },
  paper: { paddingHorizontal: 0, paddingVertical: 0, overflow: 'hidden', alignSelf: 'center', width: 260 },
  band: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  lines: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm },
  lineRow: { flexDirection: 'row', justifyContent: 'space-between' },
  gap: { height: space.xs },
  paperFoot: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingVertical: space.md },
  total: { alignItems: 'flex-end' },
  stamp: { position: 'absolute', right: 18, top: 70, borderWidth: 2.5, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2, transform: [{ rotate: '-14deg' }] },
  stampText: { letterSpacing: 3 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill },
});
