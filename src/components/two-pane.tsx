import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { IconName } from '@/components/icon';
import { PaneProvider } from '@/components/pane';
import { EmptyState } from '@/components/states';
import { LIST_PANE_WIDTH, useSizeClass } from '@/theme/size-class';
import { useTheme } from '@/theme/theme-provider';

const ID = /^[0-9a-f-]{8,}$/i;

/**
 * List on the left, the chosen record on the right, on expanded screens (unfolded foldables,
 * tablets). On phones and medium widths only the list shows and records open as screens.
 */
export function TwoPane({ kind, list, detail, emptyIcon, emptyTitle }: {
  kind: 'customers' | 'documents';
  list: ReactNode;
  detail: (id: string) => ReactNode;
  emptyIcon: IconName;
  emptyTitle: string;
}) {
  const size = useSizeClass();
  const { colors } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const wide = size === 'expanded';

  const select = useCallback(
    (href: string) => {
      const prefix = `/${kind}/`;
      const id = href.startsWith(prefix) ? href.slice(prefix.length) : '';
      if (!wide || !ID.test(id)) return false;
      setSelected(id);
      return true;
    },
    [kind, wide],
  );
  const listValue = useMemo(() => ({ select }), [select]);
  const detailValue = useMemo(() => ({ embedded: true, select, close: () => setSelected(null) }), [select]);

  if (!wide) return <>{list}</>;
  return (
    <View style={styles.row}>
      <View style={[styles.list, { borderRightColor: colors.border }]}>
        <PaneProvider value={listValue}>{list}</PaneProvider>
      </View>
      <View style={styles.detail}>
        {selected ? (
          <PaneProvider key={selected} value={detailValue}>{detail(selected)}</PaneProvider>
        ) : (
          <View style={[styles.detail, { backgroundColor: colors.background }]}>
            <EmptyState icon={emptyIcon} title={emptyTitle} message="It opens here, next to the list." />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  list: { width: LIST_PANE_WIDTH, borderRightWidth: StyleSheet.hairlineWidth },
  detail: { flex: 1, justifyContent: 'center' },
});
