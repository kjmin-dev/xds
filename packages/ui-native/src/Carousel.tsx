import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from "react";
import {
  I18nManager,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import {
  type CarouselLayout,
  carouselPages,
  restingSlide,
  sameLayout,
  slideIndex,
  slideOffset,
} from "./carouselPages.ts";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import { useReducedMotion } from "./motion.ts";
import { themed, useColors } from "./theme.ts";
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
  const styles = useStyles();
  const c = useColors();
  const [own, setOwn] = useState(0);
  const [width, setWidth] = useState(0);
  const [settled, setSettled] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Whether the scroll view has moved since the last stop that was taken in. Android reports the
  // end of one paged swipe twice, and the second must not be taken for another swipe.
  const scrolled = useRef(false);
  // Whether the next move replaces a loop's copy with the slide it copies, which shows the same.
  const jump = useRef(false);
  const laid = useRef<CarouselLayout | undefined>(undefined);
  const reduced = useReducedMotion();
  const rtl = I18nManager.isRTL;
  const count = items.length;
  const circular = loop && count > 1;
  const value = index ?? own;
  const current = Math.max(0, Math.min(count - 1, Number.isFinite(value) ? Math.floor(value) : 0));
  useEffect(() => {
    const layout = { count, loop: circular, rtl, width };
    // Only a change of slide travels. When the pages themselves move, on a rotation or when
    // slides arrive, the slide in sight is put back where it now is, at once.
    const travels = laid.current !== undefined && sameLayout(laid.current, layout);
    laid.current = layout;
    if (width > 0 && count > 0)
      scroll.current?.scrollTo({
        x: slideOffset(current, layout),
        animated: travels && !reduced && !jump.current,
      });
    jump.current = false;
  }, [width, count, current, circular, rtl, reduced, settled]);
  const choose = (n: number) => {
    if (!count) return;
    const next = slideIndex(n, count, loop);
    if (next === current) return;
    if (index === undefined) setOwn(next);
    onIndexChange?.(next);
  };
  // The end copies let native paging cross both ends. On settle the equivalent
  // real page takes its place without an animation or another change event.
  const pages = carouselPages({ count, loop: circular, rtl });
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
        style={styles.scroll}
        scrollEventThrottle={16}
        onScroll={() => {
          scrolled.current = true;
        }}
        // Every stop on a page counts, not only a drag's: a screen reader's scroll gesture
        // turns the page without one. A stop on the current slide's own page, which is where
        // this component's own moves end, changes nothing.
        onMomentumScrollEnd={(e) => {
          if (!scrolled.current) return;
          const slide = restingSlide(e.nativeEvent.contentOffset.x, {
            count,
            loop: circular,
            rtl,
            width,
          });
          if (slide === undefined) return;
          scrolled.current = false;
          if (slide === current) return;
          jump.current = slide < 0 || slide >= count;
          choose(slide);
          // An owner may keep its index, and a loop's copy is not where its slide is: either
          // way the scroll view goes to where the current slide is.
          setSettled((n) => n + 1);
        }}
      >
        {pages.map(({ slide, index: at }) => {
          const item = items[at];
          return (
            item && (
              <View
                key={
                  slide < 0
                    ? `before:${item.id}`
                    : slide >= count
                      ? `after:${item.id}`
                      : `slide:${item.id}`
                }
                role="group"
                aria-label={item.label}
                accessibilityElementsHidden={slide !== current}
                importantForAccessibility={slide === current ? "auto" : "no-hide-descendants"}
                style={{ width, direction: rtl ? "rtl" : "ltr" }}
              >
                {item.content}
              </View>
            )
          );
        })}
      </ScrollView>
      {showControls && (
        <View style={styles.row}>
          <IconButton
            icon={rtl ? chevronRight : chevronLeft}
            label={labels.previousSlide}
            variant="ghost"
            size="sm"
            disabled={count < 2 || (!loop && current === 0)}
            onPress={() => choose(current - 1)}
          />
          <IconButton
            icon={rtl ? chevronLeft : chevronRight}
            label={labels.nextSlide}
            variant="ghost"
            size="sm"
            disabled={count < 2 || (!loop && current === count - 1)}
            onPress={() => choose(current + 1)}
          />
        </View>
      )}
      {showIndicators && (
        <View style={[styles.row, styles.wrap]}>
          {items.map((item, i) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: i === current }}
              onPress={() => choose(i)}
              style={styles.indicator}
            >
              <View
                style={[
                  styles.dot,
                  {
                    borderColor: c.carouselInactive,
                    backgroundColor: i === current ? c.carouselActive : "transparent",
                  },
                ]}
              />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const useStyles = themed(({ border, radius, space, size }) =>
  StyleSheet.create({
    // The pages are counted from the left in either direction; each slide takes the reading
    // direction back for what it holds.
    scroll: {
      direction: "ltr",
    },
    row: {
      flexDirection: "row",
      justifyContent: "center",
    },
    wrap: {
      flexWrap: "wrap",
    },
    indicator: {
      width: size.touch.targetMin,
      height: size.touch.targetMin,
      alignItems: "center",
      justifyContent: "center",
    },
    dot: {
      height: space[2],
      width: space[2],
      borderRadius: radius.full,
      borderWidth: border.width.thin,
    },
  }),
);
