// What an ejected component takes from the library: the hooks and types the components share,
// the parts of a component that another draws, the classes and helpers of @acme/ui-core that a
// component's own recipe does not hold, and the token values a component reads. `xds eject`
// copies a component's own sources into an app; every other import of the copy comes from here
// (`@xds/solid/base` once published), so the copy keeps working as the library moves on.
//
// What is here is public: a release that removes or changes a name breaks the apps that ejected
// a component that uses it, as a change to a component's props does.
// @if template
// npm/web/eject.test.ts fails when a copy imports a name that is not here, and when a name here
// is used by no copy.
// @endif

// keep-sorted start block=yes by_regex=['from "([^"]+)"']
export { useDefaults } from "./Defaults.tsx";
export { useLabels } from "./Labels.tsx";
export { PlaceRow } from "./ListRow.tsx";
export { TooltipBeside } from "./Tooltip.tsx";
export { composeRefs, createControllable, resetWithForm } from "./controllable.ts";
export { keepChecked, keepValue } from "./controlled.ts";
export { createConversationFeed } from "./conversation-feed.ts";
export { createDirection } from "./direction.ts";
export { modalPopover } from "./modal-popover.ts";
export { createPanel } from "./panel.ts";
export { createPicture } from "./picture.ts";
export { Portal } from "./portal.tsx";
export { createPresence } from "./presence.ts";
export { layStyle, type RootProps, rootAttributes } from "./root.ts";
export { createItemProps } from "./rows.ts";
export { createSubmenu } from "./submenu.ts";
export { provideTrigger, TriggerContext, type TriggerProps, withTrigger } from "./trigger.ts";
export { createVirtualRows } from "./virtual-rows.ts";
export { withStyle } from "./zag-style.ts";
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
// keep-sorted end
