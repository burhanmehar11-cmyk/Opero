import { router, Stack } from 'expo-router';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { View } from 'react-native';

import { HeaderAction } from '@/components/ledger';
import { space } from '@/theme/tokens';

/**
 * Two-pane layouts on wide screens (D-046). A list pane can take over opening an item
 * (`select`), and a detail pane rendered beside it is `embedded`: it has no native header,
 * and "back" closes the pane instead of leaving the screen.
 */
interface PaneValue {
  embedded: boolean;
  /** Returns true when the list pane shows this href itself. */
  select?: (href: string) => boolean;
  close?: () => void;
}

const PaneContext = createContext<PaneValue>({ embedded: false });

export function PaneProvider({ value, children }: { value: Partial<PaneValue>; children: ReactNode }) {
  const parent = useContext(PaneContext);
  const merged = useMemo(() => ({ ...parent, ...value }), [parent, value]);
  return <PaneContext.Provider value={merged}>{children}</PaneContext.Provider>;
}

export function usePane(): PaneValue {
  return useContext(PaneContext);
}

/** Opens a record: beside the list on wide screens, as a new screen otherwise. */
export function useOpen(): (href: string) => void {
  const { select } = usePane();
  return (href) => {
    if (select?.(href)) return;
    router.push(href as never);
  };
}

/** Leaves a detail screen, or closes it when it is shown as a pane. */
export function useBack(): () => void {
  const { embedded, close } = usePane();
  return () => {
    if (embedded) close?.();
    else router.back();
  };
}

/** The one text action of a screen: in the native header, or above the content in a pane. */
export function ScreenAction({ label, onPress }: { label: string; onPress: () => void }) {
  const { embedded } = usePane();
  if (!embedded) return <Stack.Screen options={{ headerRight: () => <HeaderAction label={label} onPress={onPress} /> }} />;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: -space.md }}>
      <HeaderAction label={label} onPress={onPress} />
    </View>
  );
}
