---
paths:
  - "packages/ui-native/**"
  - "apps/mobile/**"
  - "tools/lint/react-native.ts"
---

# React Native and Expo

## Component conventions

- In React Native, a component takes every token from the theme in effect, never from a constant: `useColors()`, `useControl()` and `useTheme()`, and a style sheet built with `themed()`, once per theme. A component with a variant, size, tone, shape, ratio or layout takes its default from `useDefaults()` (`defaults.ts`), and a component drawn inside another passes every such option explicitly; its own text is `PartText`, which takes nothing from `Defaults`. Every component puts the app's `style` on its root view, or on its surface for an overlay.
- The React components (`packages/ui`, `packages/ui-native`) are compiled by React Compiler: in `apps/mobile` by Expo's preset (`experiments.reactCompiler`), and in the published `@xds/react-native` by its build, since an app's compiler leaves its dependencies alone. The compiler leaves out, silently, a component or a hook it cannot follow, so `mise run check:js` and the package build fail when it does (`tools/react-compiler`). Do not read or write a ref while a component renders: keep an animated value with `useAnimated`, read what a handler made once needs through `useLatest`, and make a pan responder with `usePanHandlers` (`packages/ui-native/src/motion.ts`). Name a ref that one of our own hooks returns `…Ref`, which is how the compiler knows it. Where a function has to stay as it is, opt it out with `"use no memo"` and a comment that says why.
- In React Native, a row drawn many times (a menu's row, a calendar's day, an accordion's item) is wrapped in `memo` and handed one function for all the rows, which takes the row's own value, so that a press that changes two rows draws two. Keep it so when you add one. A sheet's rows are drawn by `MenuList` from data, only while the sheet is open, and it draws a long list through a `FlatList`. A sheet's drag is a Gesture Handler pan (`BottomSheet.tsx`), and a list that scrolls in a sheet is Gesture Handler's `ScrollView` or `FlatList` with `useSheetList()` spread on it, so that the two decide natively which takes a drag; React Native's own scroll views take it before the sheet can ask.
- The components are drawn in tests by React Native itself, as on iOS and as on Android (`packages/ui-native/test`, Jest with `jest-expo` and React Native Testing Library), compiled by React Compiler as an app gets them (`jest.config.cjs`), and what is checked is what reaches the native views (`said.tsx`). `labels.test.tsx` goes by the contract: each label it gives a component is said by that component, or is listed under `ELSEWHERE` with why it is not. `fields.test.tsx` holds each field to saying its label and its message. What needs no drawing stays a `*.test.ts` beside the source, which Node runs. Run one file with `pnpm exec jest <name>` in `packages/ui-native`.
- Add a native package to the Expo app with `pnpm exec expo install <package>` in `apps/mobile`, not `pnpm add`, so that it gets the version the Expo SDK expects.

## Moving to the next Expo SDK

The Expo app stays on the versions its SDK expects: `mise run //mobile:check` fails when an installed native package differs from the list in the installed `expo` package. It reads only that list, offline, so it does not fail when Expo publishes a newer patch; moving to one is a change of its own.

1. Wait until the `expo` release is a day old (pnpm's minimum release age) and, for a new SDK, until `https://api.expo.dev/v2/versions/latest` lists Expo Go for it: `mise run //mobile:ios` runs the app in Expo Go.
2. In `apps/mobile`, run `pnpm add expo@~<sdk>.0.<patch>`, then `pnpm exec expo install --fix`, which moves every native package to the SDK's version. It leaves `typescript` alone: `expo.install.exclude` in `apps/mobile/package.json` keeps the catalog's version, which moves with tsrs.
3. Give `packages/ui-native` the app's new versions in its peer and dev dependencies. `@react-native/jest-preset` has React Native's version, and `jest-expo` is the newest one of the SDK whose peers take that preset.
4. Compare the versions of `react` and `react-dom` the SDK pins with the catalog's in `pnpm-workspace.yaml`, which the web targets share. If they cannot take the SDK's React, give the two mobile packages a named catalog of their own (`catalogs.native`, under `@if mobile-react-native`) rather than versions of their own.
5. Read the breaking changes of the SDK and of its React Native release, then run `mise run check:js` and open the design preview in Expo Go on iOS and Android, in both color modes.
