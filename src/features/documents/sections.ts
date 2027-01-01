/**
 * Line sections: consecutive lines with the same section name print under one heading
 * ("Aluminium work", "Glass work", "Installation"). Sections never change totals; their
 * subtotals are sums of the line amounts that `calculateTotals` already produced.
 */
export interface LineGroup {
  /** Null for lines before the first section. */
  title: string | null;
  /** Indexes into the document's line list, in order. */
  indexes: number[];
  /** Sum of the group's line amounts (after line discounts, before tax), minor units. */
  subtotal: number;
}

export function sectionName(s: string | null | undefined): string | null {
  const t = s?.trim();
  return t ? t : null;
}

export function lineGroups(items: readonly { section?: string | null }[], lineAmounts: readonly number[]): LineGroup[] {
  const groups: LineGroup[] = [];
  items.forEach((it, k) => {
    const title = sectionName(it.section);
    const last = groups[groups.length - 1];
    if (last && last.title === title) {
      last.indexes.push(k);
      last.subtotal += lineAmounts[k] ?? 0;
    } else {
      groups.push({ title, indexes: [k], subtotal: lineAmounts[k] ?? 0 });
    }
  });
  return groups;
}

/** True when the lines use sections at all (a heading is worth printing). */
export function hasSections(items: readonly { section?: string | null }[]): boolean {
  return items.some((i) => sectionName(i.section) !== null);
}

/** Section names already used on a document, in order, for quick picking. */
export function usedSections(items: readonly { section?: string | null }[]): string[] {
  const out: string[] = [];
  for (const i of items) {
    const t = sectionName(i.section);
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}
