import { type ReactNode, useEffect, useRef } from "react";
import { type HostInstance, type StyleProp, View, type ViewStyle } from "react-native";
import { TargetNames } from "./tourPlace.ts";

/**
 * The named parts of every screen. A Tour is often written far from what it points at, at the
 * root of the app, so the names are the app's and not those of a provider around both.
 */
export const tourTargets: TargetNames<HostInstance> = new TargetNames();

export type TourTargetProps = {
  /** What a TourStep's `target` calls it. */
  name: string;
  children: ReactNode;
  /** Put on the view around what it names, which is laid out as a View is. */
  style?: StyleProp<ViewStyle>;
};

/** Names the part of the screen inside it, for a Tour to point at. */
export function TourTarget({ name, children, style }: TourTargetProps) {
  const viewRef = useRef<HostInstance>(null);
  useEffect(() => {
    const view = viewRef.current;
    return view ? tourTargets.add(name, view) : undefined;
  }, [name]);
  return (
    // A view with no look of its own would otherwise be left out, and there is none to find.
    <View ref={viewRef} collapsable={false} style={style}>
      {children}
    </View>
  );
}
