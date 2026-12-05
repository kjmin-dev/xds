import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from "react";
import {
  I18nManager,
  Pressable,
  ScrollView,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import { useReducedMotion } from "./motion.ts";
import { useColors, useControl, useTheme } from "./theme.ts";
export type CarouselItem = { id: string; label: string; content: ReactNode };
export type CarouselProps = {
  label: string;
  items: readonly CarouselItem[];
  index?: number;
  loop?: boolean;
  showControls?: boolean;
  showIndicators?: boolean;
  onIndexChange?: (index: number) => void;
  style?: StyleProp<ViewStyle>;
};
export function Carousel({
  label,
  items,
  index,
  loop = false,
  showControls = true,
  showIndicators = true,
  onIndexChange,
  style,
}: CarouselProps) {
  const labels = useLabels();
  const c = useColors();
  const { space, radius, border } = useTheme();
  const control = useControl();
  const [own, setOwn] = useState(0);
  const [width, setWidth] = useState(0);
  const [settled, setSettled] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const dragging = useRef(false);
  const reduced = useReducedMotion();
  const rtl = I18nManager.isRTL;
  const count = items.length;
  const value = index ?? own;
  const current = Math.max(0, Math.min(count - 1, Number.isFinite(value) ? Math.floor(value) : 0));
  useEffect(() => {
    if (width > 0 && count > 0)
      scroll.current?.scrollTo({
        x: (rtl ? count - 1 - current : current) * width,
        animated: !reduced,
      });
  }, [width, count, current, rtl, reduced, settled]);
  const choose = (n: number) => {
    if (!count) return;
    const next = loop ? (n + count) % count : Math.max(0, Math.min(count - 1, n));
    if (next === current) return;
    if (index === undefined) setOwn(next);
    onIndexChange?.(next);
  };
  const pages = rtl ? [...items].reverse() : items;
  return (
    <View
      style={style}
      role="group"
      accessibilityLabel={label}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ direction: "ltr" }}
        onScrollBeginDrag={() => {
          dragging.current = true;
        }}
        onMomentumScrollEnd={(e) => {
          if (!dragging.current || !width) return;
          dragging.current = false;
          const page = Math.round(e.nativeEvent.contentOffset.x / width);
          choose(rtl ? count - 1 - page : page);
          setSettled((n) => n + 1);
        }}
      >
        {pages.map((item, i) => (
          <View
            key={item.id}
            accessibilityElementsHidden={(rtl ? count - 1 - i : i) !== current}
            importantForAccessibility={
              (rtl ? count - 1 - i : i) === current ? "auto" : "no-hide-descendants"
            }
            style={{ width, direction: rtl ? "rtl" : "ltr" }}
          >
            {item.content}
          </View>
        ))}
      </ScrollView>
      {showControls && (
        <View style={{ flexDirection: "row", justifyContent: "center" }}>
          <IconButton
            icon={rtl ? "chevron-right" : "chevron-left"}
            label={labels.previousSlide}
            variant="ghost"
            size="sm"
            disabled={count < 2 || (!loop && current === 0)}
            onPress={() => choose(current - 1)}
          />
          <IconButton
            icon={rtl ? "chevron-left" : "chevron-right"}
            label={labels.nextSlide}
            variant="ghost"
            size="sm"
            disabled={count < 2 || (!loop && current === count - 1)}
            onPress={() => choose(current + 1)}
          />
        </View>
      )}
      {showIndicators && (
        <View style={{ flexDirection: "row", justifyContent: "center", flexWrap: "wrap" }}>
          {items.map((item, i) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: i === current }}
              onPress={() => choose(i)}
              style={{
                width: control.targetMin,
                height: control.targetMin,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  height: space[2],
                  width: space[2],
                  borderRadius: radius.full,
                  borderWidth: border.width.thin,
                  borderColor: c.carouselInactive,
                  backgroundColor: i === current ? c.carouselActive : "transparent",
                }}
              />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
