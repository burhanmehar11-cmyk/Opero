import { useWindowDimensions } from 'react-native';

/** Android window size classes (dp). */
export type SizeClass = 'compact' | 'medium' | 'expanded';

export const MEDIUM_MIN = 600;
export const EXPANDED_MIN = 840;
/** Readable width of a content column on medium and expanded screens. */
export const CONTENT_MAX_WIDTH = 720;
/** Width of the list pane when two panes are shown. */
export const LIST_PANE_WIDTH = 400;

export function sizeClassFor(width: number): SizeClass {
  if (width >= EXPANDED_MIN) return 'expanded';
  if (width >= MEDIUM_MIN) return 'medium';
  return 'compact';
}

/** Phones (smallest side under 600 dp) stay portrait; foldables and tablets may rotate. */
export function isPhoneSized(width: number, height: number): boolean {
  return Math.min(width, height) < MEDIUM_MIN;
}

/** Updates live when a foldable is folded or unfolded, or the window is resized. */
export function useSizeClass(): SizeClass {
  const { width } = useWindowDimensions();
  return sizeClassFor(width);
}
