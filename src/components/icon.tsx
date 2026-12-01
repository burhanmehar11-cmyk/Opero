import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import type { ColorRoles } from '@/theme/colors';
import { useTheme } from '@/theme/theme-provider';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 22, color = 'text', rawColor }: { name: IconName; size?: number; color?: keyof ColorRoles; rawColor?: string }) {
  const { colors } = useTheme();
  return <Ionicons name={name} size={size} color={rawColor ?? colors[color]} accessible={false} importantForAccessibility="no" />;
}
