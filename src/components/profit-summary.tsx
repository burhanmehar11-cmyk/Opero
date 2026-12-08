import { View } from 'react-native';

import { SectionTitle, SummaryRow } from '@/components/ledger';
import { Text } from '@/components/text';
import type { DocumentProfit } from '@/features/documents/profit';
import { formatRateBp } from '@/lib/money';
import { space } from '@/theme/tokens';

/**
 * "Your profit" block on a quote or invoice. Built from the private cost on each line; it is
 * never printed on the PDF or included in the message to the customer.
 */
export function ProfitSummary({ profit, format }: { profit: DocumentProfit; format: (minor: number) => string }) {
  const loss = profit.profitMinor < 0;
  const missing = profit.linesMissingCost;
  return (
    <View style={{ gap: space.sm }} testID="profit-summary">
      <SectionTitle title="Your profit" />
      <Text variant="caption" color="textMuted" style={{ marginTop: -space.xs }}>Only you see this. It isn’t on the PDF.</Text>
      <SummaryRow label="Price before tax" value={format(profit.revenueMinor)} />
      <SummaryRow label="Your costs" value={`−${format(profit.costMinor)}`} />
      <SummaryRow
        label={loss ? 'Loss' : 'Profit'}
        value={format(profit.profitMinor)}
        color={loss ? 'danger' : 'success'}
        strong
        hint={profit.marginBp === null ? undefined : `${formatRateBp(profit.marginBp)} margin`}
      />
      {missing ? (
        <Text variant="caption" color="warning" accessibilityRole="alert">
          {missing === 1 ? '1 line has no cost yet, so profit may be lower.' : `${missing} lines have no cost yet, so profit may be lower.`}
        </Text>
      ) : null}
    </View>
  );
}
