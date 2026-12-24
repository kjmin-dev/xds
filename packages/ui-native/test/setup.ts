import { View } from "react-native";

// React Native gives a mounted view the DOM's own way to ask where it is; its Jest preset's view,
// which nothing lays out, does not. AppShell and Tour ask it.
Object.assign(View.prototype, {
  getBoundingClientRect: () => ({ x: 0, y: 0, width: 390, height: 844 }),
});
