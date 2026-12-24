import { blackHex, colorFraction, hexHsv, hsvHex, normalizeHex, type Hsv } from "@acme/tokens";
import { memo, useRef, useState } from "react";
import {
  I18nManager,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { BottomSheet, useSheetPan } from "./BottomSheet.tsx";
import { type AreaTouch, endTouch, followTouch } from "./colorAreaTouch.ts";
import { useLabels } from "./labels.ts";
import { PartText } from "./Text.tsx";
import { themed, useColors, useTheme, useControl } from "./theme.ts";

export type ColorPickerProps = {
  label: string;
  value?: string;
  swatches?: readonly string[];
  description?: string;
  error?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
  onCommit?: (value: string) => void;
  style?: StyleProp<ViewStyle>;
};

const ColorTrackGradient = memo(
  ({
    hue,
    end,
    rtl,
    trackHeight,
    borderRadius,
  }: {
    hue: boolean;
    /** The color the tone ends in. The hue track is the same for every color, and has none. */
    end: string | undefined;
    rtl: boolean;
    trackHeight: number;
    borderRadius: number;
  }) => {
    return (
      <Svg width="100%" height={trackHeight} pointerEvents="none">
        <Defs>
          <LinearGradient
            id="tone"
            x1={rtl ? "100%" : "0%"}
            x2={rtl ? "0%" : "100%"}
            y1="0%"
            y2="0%"
          >
            {hue
              ? Array.from({ length: 7 }, (_, i) => (
                  <Stop key={i} offset={i / 6} stopColor={hsvHex({ h: i * 60, s: 1, v: 1 })} />
                ))
              : [
                  <Stop key="white" offset="0" stopColor="white" />,
                  <Stop key="hue" offset="1" stopColor={end} />,
                ]}
          </LinearGradient>
          <LinearGradient id="shade" x1="0%" x2="0%" y1="0%" y2="100%">
            <Stop offset="0" stopColor="black" stopOpacity={0} />
            <Stop offset="1" stopColor="black" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" rx={borderRadius} fill="url(#tone)" />
        {!hue && <Rect width="100%" height="100%" rx={borderRadius} fill="url(#shade)" />}
      </Svg>
    );
  },
);

function ColorArea({
  hsv,
  hue,
  label,
  update,
}: {
  hsv: Hsv;
  hue: boolean;
  label: string;
  update: (hsv: Hsv, end: boolean) => void;
}) {
  const sheetPan = useSheetPan();
  const styles = useStyles();
  const { space, border, radius } = useTheme();
  const control = useControl();
  const c = useColors();
  const [width, setWidth] = useState(0);
  const touch = useRef<AreaTouch>({ last: undefined });
  const rtl = I18nManager.isRTL;
  const height = hue ? control.targetMin : space[12] * 3;
  const trackHeight = hue ? space[3] : height;
  const point = (x: number, y: number, end: boolean) => {
    if (!width) return;
    const fraction = colorFraction(x / width);
    const logical = rtl ? 1 - fraction : fraction;
    update(
      hue ? { ...hsv, h: logical * 360 } : { ...hsv, s: logical, v: 1 - colorFraction(y / height) },
      end,
    );
  };
  const pan = usePanGesture({
    block: sheetPan,
    minDistance: 0,
    disableReanimated: true,
    onBegin: (e) => followTouch(touch.current, e, point),
    onUpdate: (e) => followTouch(touch.current, e, point),
    onFinalize: (e) => endTouch(touch.current, e, point),
  });
  const x = (hue ? hsv.h / 360 : hsv.s) * width;
  // The thumb is as wide as the web's, whose dark ring is drawn around it.
  const size = space[4] + 2 * border.width.thin;
  return (
    <GestureDetector gesture={pan}>
      <View
        collapsable={false}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{
          min: 0,
          max: hue ? 360 : 100,
          now: Math.round(hue ? hsv.h : hsv.s * 100),
          text: hue ? String(Math.round(hsv.h)) : hsvHex(hsv),
        }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => {
          const delta = e.nativeEvent.actionName === "increment" ? 1 : -1;
          update(
            hue
              ? { ...hsv, h: (hsv.h + delta + 360) % 360 }
              : { ...hsv, s: colorFraction(hsv.s + delta / 100) },
            true,
          );
        }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[styles.area, { height }]}
      >
        <ColorTrackGradient
          hue={hue}
          end={hue ? undefined : hsvHex({ h: hsv.h, s: 1, v: 1 })}
          rtl={rtl}
          trackHeight={trackHeight}
          borderRadius={radius.sm}
        />
        {/* A light line inside a dark one: one of the two stands out from any color under it. */}
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: (rtl ? width - x : x) - size / 2,
              top: (hue ? height / 2 : (1 - hsv.v) * height) - size / 2,
              backgroundColor: c.colorPickerThumbDark,
            },
          ]}
        >
          <View
            style={[
              styles.thumbColor,
              {
                borderColor: c.colorPickerThumbLight,
                backgroundColor: hsvHex(hue ? { ...hsv, s: 1, v: 1 } : hsv),
              },
            ]}
          />
        </View>
      </View>
    </GestureDetector>
  );
}

export function ColorPicker({
  label,
  value,
  description,
  error,
  swatches = [],
  disabled = false,
  onChange,
  onCommit,
  style,
}: ColorPickerProps) {
  const [own, setOwn] = useState<Hsv>(() => hexHsv(value ?? blackHex));
  const [open, setOpen] = useState(false);
  const external = value === undefined ? undefined : (normalizeHex(value) ?? blackHex);
  const hsv = external !== undefined && hsvHex(own) !== external ? hexHsv(external) : own;
  const hex = hsvHex(hsv);
  const [draft, setDraft] = useState<string | null>(null);
  const labels = useLabels();
  const c = useColors();
  const styles = useStyles();
  const update = (next: Hsv, end: boolean) => {
    if (disabled) return;
    const text = hsvHex(next);
    setOwn(next);
    setDraft(null);
    if (text !== hex) onChange?.(text);
    if (end) onCommit?.(text);
  };
  const finalize = () => {
    const text = normalizeHex(draft ?? undefined);
    setDraft(null);
    if (text && text !== hex) update(hexHsv(text), true);
  };
  const sample = (color: string) => [
    styles.sample,
    { backgroundColor: color, borderColor: c.colorPickerBorder },
  ];
  return (
    <View style={[styles.root, style]}>
      <PartText variant="label">{label}</PartText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: hex }}
        accessibilityHint={error ?? description}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={styles.trigger}
      >
        <View style={sample(hex)} />
        <PartText>{hex}</PartText>
      </Pressable>
      {(error || description) && (
        <PartText style={{ color: error ? c.colorPickerError : c.colorPickerText }}>
          {error ?? description}
        </PartText>
      )}
      <BottomSheet
        title={label}
        open={open && !disabled}
        onClose={() => {
          finalize();
          setOpen(false);
        }}
      >
        <View style={styles.sheet}>
          <ColorArea hsv={hsv} hue={false} label={labels.colorArea} update={update} />
          <ColorArea hsv={hsv} hue label={labels.hue} update={update} />
          <View style={styles.swatches}>
            {[...new Set(swatches.map(normalizeHex).filter((s): s is string => !!s))].map((v) => (
              <Pressable
                key={v}
                accessibilityRole="button"
                accessibilityLabel={v}
                accessibilityState={{ selected: v === hex }}
                style={styles.swatch}
                onPress={() => update(hexHsv(v), true)}
              >
                <View style={sample(v)} />
              </Pressable>
            ))}
          </View>
          <PartText variant="label">{labels.hexColor}</PartText>
          <TextInput
            accessibilityLabel={labels.hexColor}
            autoCapitalize="characters"
            autoCorrect={false}
            value={draft ?? hex}
            onChangeText={setDraft}
            onEndEditing={finalize}
            style={[styles.hex, { color: c.colorPickerText, borderColor: c.colorPickerBorder }]}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const useStyles = themed(({ border, font, radius, space, size }) => {
  const control = size.touch;
  return StyleSheet.create({
    root: {
      gap: space[1],
    },
    trigger: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      minHeight: control.targetMin,
      gap: space[2],
    },
    sample: {
      width: control.iconLg,
      height: control.iconLg,
      borderWidth: border.width.thin,
      borderRadius: radius.sm,
    },
    sheet: {
      gap: space[3],
    },
    // A point of the area is counted from the left in either direction, as its gradient is drawn.
    area: {
      justifyContent: "center",
      direction: "ltr",
    },
    thumb: {
      position: "absolute",
      width: space[4] + 2 * border.width.thin,
      height: space[4] + 2 * border.width.thin,
      padding: border.width.thin,
      borderRadius: radius.full,
    },
    thumbColor: {
      flex: 1,
      borderWidth: border.width.thin,
      borderRadius: radius.full,
    },
    swatches: {
      flexDirection: "row",
      flexWrap: "wrap",
    },
    swatch: {
      minWidth: control.targetMin,
      minHeight: control.targetMin,
      alignItems: "center",
      justifyContent: "center",
    },
    hex: {
      fontFamily: font.family.mono[0],
      borderWidth: border.width.thin,
      borderRadius: radius.sm,
      padding: space[2],
      minHeight: control.targetMin,
    },
  });
});
