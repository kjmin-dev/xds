import { blackHex, colorFraction, hexHsv, hsvHex, normalizeHex, type Hsv } from "@acme/tokens";
import { useState } from "react";
import {
  I18nManager,
  Pressable,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { BottomSheet, useSheetPan } from "./BottomSheet.tsx";
import { useLabels } from "./labels.ts";
import { PartText } from "./Text.tsx";
import { useColors, useTheme, useControl } from "./theme.ts";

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
  const { space, border, radius } = useTheme();
  const control = useControl();
  const c = useColors();
  const [width, setWidth] = useState(0);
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
    onBegin: (e) => point(e.x, e.y, false),
    onUpdate: (e) => point(e.x, e.y, false),
    onFinalize: (e) => {
      if (!e.canceled) point(e.x, e.y, true);
    },
  });
  const x = (hue ? hsv.h / 360 : hsv.s) * width;
  const size = space[4];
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
        style={{ height, justifyContent: "center", direction: "ltr" }}
      >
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
                    <Stop key="hue" offset="1" stopColor={hsvHex({ ...hsv, s: 1, v: 1 })} />,
                  ]}
            </LinearGradient>
            <LinearGradient id="shade" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0" stopColor="black" stopOpacity={0} />
              <Stop offset="1" stopColor="black" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" rx={radius.sm} fill="url(#tone)" />
          {!hue && <Rect width="100%" height="100%" rx={radius.sm} fill="url(#shade)" />}
        </Svg>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: (rtl ? width - x : x) - size / 2,
            top: (hue ? height / 2 : (1 - hsv.v) * height) - size / 2,
            width: size,
            height: size,
            borderRadius: radius.full,
            borderWidth: border.width.thick,
            borderColor: c.colorPickerBorder,
            backgroundColor: hsvHex(hue ? { ...hsv, s: 1, v: 1 } : hsv),
          }}
        />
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
  const { space, border, radius, font } = useTheme();
  const size = useControl();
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
  const sample = (color: string) => ({
    backgroundColor: color,
    borderWidth: border.width.thin,
    borderColor: c.colorPickerBorder,
    width: size.iconLg,
    height: size.iconLg,
    borderRadius: radius.sm,
  });
  return (
    <View style={[{ gap: space[1] }, style]}>
      <PartText variant="label">{label}</PartText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: hex }}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          alignSelf: "flex-start",
          minHeight: size.targetMin,
          gap: space[2],
        }}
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
        <View style={{ gap: space[3] }}>
          <ColorArea hsv={hsv} hue={false} label={labels.colorArea} update={update} />
          <ColorArea hsv={hsv} hue label={labels.hue} update={update} />
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {[...new Set(swatches.map(normalizeHex).filter((s): s is string => !!s))].map((v) => (
              <Pressable
                key={v}
                accessibilityRole="button"
                accessibilityLabel={v}
                accessibilityState={{ selected: v === hex }}
                style={{
                  minWidth: size.targetMin,
                  minHeight: size.targetMin,
                  alignItems: "center",
                  justifyContent: "center",
                }}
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
            style={{
              fontFamily: font.family.mono[0],
              color: c.colorPickerText,
              borderColor: c.colorPickerBorder,
              borderWidth: border.width.thin,
              borderRadius: radius.sm,
              padding: space[2],
              minHeight: size.targetMin,
            }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}
