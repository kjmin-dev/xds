// What an ejected React Native component takes from the library: the hooks, contexts, and types
// the components share, the parts of a component that another draws, the native glass surface
// wrapper, and the token values a component reads. `xds eject` copies a component's own sources
// into an app; every other import of the copy comes from here (`@xds/react-native/base` once
// published), so the copy keeps working as the library moves on.
//
// What is here is public: a release that removes or changes a name breaks the apps that ejected
// a component that uses it, as a change to a component's props does.
// @if template
// npm/react-native/eject.test.ts fails when a copy imports a name that is not here, and when a
// name here is used by no copy.
// @endif

export {
  blackHex,
  CODE_LANGUAGES,
  colorFraction,
  type Hsv,
  hexHsv,
  hsvHex,
  type IconName,
  normalizeHex,
  space,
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
  chevronUp,
  circleX,
  clock,
  copy,
  externalLink,
  fileText,
  gripVertical,
  type IconGlyph,
  image,
  minus,
  paperclip,
  plus,
  rotateCcw,
  search,
  send,
  slidersHorizontal,
  sparkles,
  square,
  star,
  starHalf,
  thumbsDown,
  thumbsUp,
  upload,
  x,
} from "@acme/tokens/icons";
export { avatarSize, avatarText } from "./Avatar.tsx";
export { DepartingSheet, TallSheet, useSheetPan } from "./BottomSheet.tsx";
export {
  type BadgeAppearanceSpec,
  type BadgeTone,
  type BadgeToneStyle,
  type BannerAppearanceSpec,
  type BannerTone,
  type BannerToneStyle,
  type ButtonAppearanceSpec,
  type ButtonBorderWidthRef,
  type ButtonColorRef,
  type ButtonDisabledStateSpec,
  type ButtonRadiusRef,
  type ButtonSelectedStateSpec,
  type ButtonShadowRef,
  type ButtonStateSpec,
  type ButtonVariant,
  type ButtonVariantStyle,
  type CardAppearanceSpec,
  type CardRadiusRef,
  type CardStateSpec,
  type CardVariant,
  type CardVariantStyle,
  type ChipAppearanceSpec,
  type ChipDisabledStateSpec,
  type ChipSelectedStateSpec,
  type ChipStateSpec,
  type ChipVariant,
  type ChipVariantStyle,
  type CustomBadgeTone,
  type CustomBannerTone,
  type CustomButtonVariant,
  type CustomCardVariant,
  type CustomChipVariant,
  type CustomTextVariant,
  defineBadgeTone,
  defineBannerTone,
  defineButtonVariant,
  defineCardVariant,
  defineChipVariant,
  defineTextVariant,
  isCustomBadgeTone,
  isCustomBannerTone,
  isCustomButtonVariant,
  isCustomCardVariant,
  isCustomChipVariant,
  isCustomTextVariant,
  resolveBadgeAppearance,
  resolveBannerAppearance,
  resolveButtonAppearance,
  resolveCardAppearance,
  resolveChipAppearance,
  resolveTextAppearance,
  type TextAppearanceSpec,
  type TextColorRef,
  type TextFontFamilyRef,
  type TextFontSizeRef,
  type TextFontWeightRef,
  type TextLineHeightRef,
  type TextVariant,
  type TextVariantStyle,
} from "./button-variants.ts";
export { ClearControl, useClearStyles } from "./clear-control.tsx";
export { useDefaults } from "./defaults.ts";
export { edgeScroll, scrollStep } from "./edgeScroll.ts";
export { EntryField } from "./entry-field.tsx";
export { extent } from "./extent.ts";
export { foldText } from "./foldText.ts";
export { GlassMaterial, type Surface } from "./Glass";
export { PreviewGlassTier } from "./glassPreview.ts";
export { triggerHaptic } from "./haptics.ts";
export { type ComponentLabels, useLabels } from "./labels.ts";
export { nameLabel } from "./labels-core.ts";
export { MenuList, MenuRow } from "./Menu.tsx";
export {
  type Scroller,
  scrollerOf,
  settledSpring,
  spring,
  useAnimated,
  useKeyboardHeight,
  useLatest,
  usePanHandlers,
  usePulse,
  useReducedMotion,
  useSpring,
} from "./motion.ts";
export { OptionList } from "./option-list.tsx";
export { CREATE_VALUE, listedOptions } from "./optionRows.ts";
export { SearchBox } from "./SearchField.tsx";
export { type ShellSlot, ShellSlotContext } from "./shellSlot.ts";
export { monoFamily, PartText } from "./Text.tsx";
export { FieldMessage, fieldOutline, READ_ONLY } from "./TextField.tsx";
export {
  ClearOverIcon,
  type Colors,
  ContentColor,
  type Control,
  type ControlSize,
  controlHeight,
  FieldHint,
  InText,
  MenuLongPress,
  MenuOpen,
  NewestMessage,
  type Theme,
  themed,
  useColors,
  useContrast,
  useControl,
  useMenuLongPress,
  useScheme,
  useTheme,
  useThemeAppearance,
} from "./theme.ts";
export {
  type QueuedToast,
  type ToastQueueBaseProps,
  toastQueueStep,
  type ToastTone,
} from "./toast-queue.ts";
export { ToneMark } from "./tone-mark.tsx";
export { useWindow } from "./windows.ts";
