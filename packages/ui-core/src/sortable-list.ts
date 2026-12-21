export type SortableListItem = {
  id: string;
  label: string;
  description?: string;
  disabled?: boolean;
};

export type SortableListBaseProps = {
  label: string;
  items: readonly SortableListItem[];
  disabled?: boolean;
  moveUpLabel?: string;
  moveDownLabel?: string;
};

export const SORTABLE_LIST_PARTS = {
  root: "acme-sortable-list",
  item: "acme-sortable-list__item",
  text: "acme-sortable-list__text",
  label: "acme-sortable-list__label",
  description: "acme-sortable-list__description",
  actions: "acme-sortable-list__actions",
  moveButton: "acme-sortable-list__move-button",
} as const;

export function reorderSortableIds(
  items: readonly SortableListItem[],
  fromIndex: number,
  toIndex: number,
): string[] {
  const ids = items.map((item) => item.id);
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= ids.length ||
    toIndex >= ids.length ||
    fromIndex === toIndex
  ) {
    return ids;
  }
  const [moved] = ids.splice(fromIndex, 1);
  if (moved !== undefined) ids.splice(toIndex, 0, moved);
  return ids;
}
