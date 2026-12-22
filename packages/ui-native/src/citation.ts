// React Native's name for what a screen reader offers in place of a long press.
const LONG_PRESS = "longpress";

type Citation = { id: string; domain?: string; snippet?: string };

/** What a citation's Pressable takes to choose its source and to preview it. */
export type CitationHandlers = {
  onPress: () => void;
  onLongPress?: () => void;
  accessibilityActions?: { name: string; label: string }[];
  onAccessibilityAction?: (event: { nativeEvent: { actionName: string } }) => void;
};

/**
 * A press chooses the source; a long press previews it, and so does an action named
 * `previewLabel`, since a screen reader does not pass a long press on. A source that has only its
 * title, which the citation already says, has no preview.
 */
export function citationHandlers<Item extends Citation>(
  item: Item,
  previewLabel: string,
  { onSelect, onPreview }: { onSelect: (id: string) => void; onPreview: (item: Item) => void },
): CitationHandlers {
  const onPress = () => onSelect(item.id);
  if (!item.domain && !item.snippet) return { onPress };
  const preview = () => onPreview(item);
  return {
    onPress,
    onLongPress: preview,
    accessibilityActions: [{ name: LONG_PRESS, label: previewLabel }],
    onAccessibilityAction: ({ nativeEvent }) => {
      if (nativeEvent.actionName === LONG_PRESS) preview();
    },
  };
}
