// What an ejected component takes from the library: the hooks and types the components share,
// the parts of a component that another draws, the classes and helpers of @acme/ui-core that a
// component's own recipe does not hold, and the token values a component reads. `xds eject`
// copies a component's own sources into an app; every other import of the copy comes from here
// (`@xds/react/base` once published), so the copy keeps working as the library moves on.
//
// What is here is public: a release that removes or changes a name breaks the apps that ejected
// a component that uses it, as a change to a component's props does.
// @if template
// npm/web/eject.test.ts fails when a copy imports a name that is not here, and when a name here
// is used by no copy.
// @endif

export {
  CODE_LANGUAGES,
  blackHex,
  border,
  type ColorName,
  type IconName,
  motion,
  normalizeHex,
  size,
  space,
  typography,
} from "@acme/tokens";
export {
  arrowDown,
  arrowUp,
  arrowUpDown,
  calendar,
  check,
  chevronDown,
  chevronLeft,
  chevronRight,
  chevronsUpDown,
  circleX,
  clock,
  copy,
  externalLink,
  fileText,
  gripVertical,
  type IconGlyph,
  image,
  paperclip,
  rotateCcw,
  search,
  send,
  sparkles,
  square,
  star,
  thumbsDown,
  thumbsUp,
  upload,
  x,
} from "@acme/tokens/icons";
export {
  AVATAR_SIZE,
  type AvatarSize,
  afterAnimations,
  buttonClass,
  captureFocusOrigin,
  clickSubmenuRow,
  CLOSED_SUBMENU,
  type ComponentLabels,
  type CompositionKey,
  type ControlSize,
  countLabel,
  DEFAULT_LABELS,
  dialogMachine,
  createQueryTeller,
  extent,
  focusClearedField,
  focusFromDisabled,
  focusOnClose,
  focusOnOpen,
  focusWithoutRing,
  foldText,
  type IconSize,
  initials,
  isCompositionKey,
  isControlled,
  isOwnKey,
  type IsoDate,
  type IsoTime,
  keepListKeys,
  keepScrollInReach,
  leaveEscapeToFields,
  listedOptions,
  menuDirection,
  moveRovingFocus,
  nameLabel,
  onFormReset,
  opensOnPress,
  optionGroupId,
  optionGroupProps,
  optionLines,
  optionSections,
  overlayDismissable,
  pageDirection,
  PEER_FOCUS,
  PRESSABLE_ROW,
  pictureClass,
  prefersReducedMotion,
  type RowHeights,
  type RowScroller,
  readCssMs,
  readCssPx,
  rootAttributes,
  sameRowProps,
  type SelectOption,
  selectOptionIds,
  sortableEdgeScroll,
  submenuId,
  submenuRowId,
  switchClass,
  switchLabelClass,
  type ThumbnailRatio,
  type ToastAction,
  todayIso,
  trackPointerFocus,
  underlayLayerStyle,
  createOptionScroller,
  createRowScroller,
  LIST_ROW_HEIGHTS,
  revealOptionLine,
  revealRow,
  isVirtual,
  isVirtualTable,
  pageRowValue,
  VIRTUAL_ROWS_FROM,
  type WritingDirection,
  bannerIconPath,
  type BannerTone,
  type ToastTone,
  createMarkdownReader,
  holdsCursor,
  type MarkdownBlock,
  markdownHeading,
  markdownLinks,
  type MarkdownRun,
  markdownTable,
  pressMarkdownLink,
} from "@acme/ui-core";
export { useConversationFeed } from "./conversation-feed.ts";
export { composeRefs, useControllable, useFormReset } from "./controllable.ts";
export { useDefaults } from "./Defaults.tsx";
export { useLabels } from "./Labels.tsx";
export { PlaceRow } from "./ListRow.tsx";
export { useModalPopover } from "./modal-popover.ts";
export { usePicture } from "./picture.ts";
export { usePanel } from "./panel.ts";
export { Portal } from "./portal.tsx";
export { usePresence } from "./presence.ts";
export type { RootProps } from "./root.ts";
export { TooltipBeside } from "./Tooltip.tsx";
export { useDirection } from "./direction.ts";
export { useMergedProps } from "./merged-props.ts";
export { useSubmenu } from "./submenu.ts";
export { TriggerContext, type TriggerProps, useProvideTrigger, useTrigger } from "./trigger.ts";
export { useVirtualRows } from "./virtual-rows.ts";
