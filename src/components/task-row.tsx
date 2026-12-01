import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { TaskWithCustomer } from '@/features/tasks/repo';
import { completeTask } from '@/features/tasks/service';
import { useAction } from '@/hooks/use-action';
import { formatRelativeInstant } from '@/lib/dates';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { space, touchTarget } from '@/theme/tokens';

import { Icon } from './icon';
import { Text } from './text';

export function TaskRow({ task, showCustomer = true }: { task: TaskWithCustomer; showCustomer?: boolean }) {
  const { colors } = useTheme();
  const db = useDb();
  const ws = useWorkspace();
  const done = task.status === 'done';
  const overdue = !done && !!task.due_at && task.due_at < new Date().toISOString();
  const [toggle] = useAction(async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await completeTask(db, ws.id, task.id, !done);
  });
  const when = task.due_at ? formatRelativeInstant(task.due_at, ws.timezone, ws.locale) : null;
  const subtitle = [when, showCustomer ? task.customer_name : null].filter(Boolean).join(' · ');
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
        onPress={toggle}
        hitSlop={8}
        style={styles.check}
      >
        <View style={[styles.circle, { borderColor: done ? colors.success : task.priority === 'high' ? colors.accent : colors.borderStrong, backgroundColor: done ? colors.success : 'transparent' }]}>
          {done && <Icon name="checkmark" size={15} color="onPrimary" rawColor={colors.surface} />}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${task.title}${subtitle ? `, ${subtitle}` : ''}${overdue ? ', overdue' : ''}`}
        onPress={() => router.push(`/tasks/${task.id}`)}
        style={({ pressed }) => [styles.body, pressed && { opacity: 0.7 }]}
      >
        <Text variant="bodyStrong" color={done ? 'textSubtle' : 'text'} style={done && styles.strike} numberOfLines={2}>{task.title}</Text>
        {subtitle ? (
          <View style={styles.meta}>
            {task.reminder_at && !done ? <Icon name="notifications-outline" size={13} color={overdue ? 'danger' : 'textMuted'} /> : null}
            <Text variant="callout" color={overdue ? 'danger' : 'textMuted'} numberOfLines={1}>{overdue ? `Overdue · ${subtitle}` : subtitle}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: space.md, minHeight: touchTarget + 8 },
  check: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, paddingVertical: space.sm, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  strike: { textDecorationLine: 'line-through' },
});
