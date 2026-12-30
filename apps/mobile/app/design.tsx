import {
  // keep-sorted start case=no ignore_prefixes=type
  AcmeTheme,
  BottomSheet,
  Button,
  Dialog,
  directionForLocale,
  Labels,
  type QueuedToast,
  Text,
  themed,
  Toast,
  ToastQueue,
  type ToastTone,
  useColors,
  useTheme,
  // keep-sorted end
} from "@acme/ui-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
// The design preview: every token and every component in every variant and state. The home
// screen links here; the web app has the same page at `/design`, and the desktop app opens it
// with `acme --design`.
//
// `/design?section=navigation` starts at the section with that key, and `/design?from=3` at the
// third section, for taking screenshots from a script, which can neither scroll nor tap. For the
// same reason `/design?sheet=1` opens the bottom sheet, `?menu=1` the menu, `?popover=1` the
// first popover, `?select=1` the select's list, `?datepicker=1` the calendar of the first date
// picker, `?daterange=1` the calendar of the first date range picker, `?dialog=1` the dialog and
// `?toast=1` the toast, which then stays.
//
// Each section is a component of its own in src/design (not here: Expo Router makes a route of
// every file in app/), with its own state and fixtures. This screen keeps what the address
// decides, the overlays any section can open, and the order of the sections.
import { SafeAreaView } from "react-native-safe-area-context";
import { AccordionSection } from "../src/design/AccordionSection.tsx";
import { AppShellSection } from "../src/design/AppShellSection.tsx";
import { BadgesSection } from "../src/design/BadgesSection.tsx";
import { BannersSection } from "../src/design/BannersSection.tsx";
import { ButtonsSection } from "../src/design/ButtonsSection.tsx";
import { CardSection } from "../src/design/CardSection.tsx";
import { CarouselSection } from "../src/design/CarouselSection.tsx";
import { ChartSection } from "../src/design/ChartSection.tsx";
import { CheckboxGroupSection } from "../src/design/CheckboxGroupSection.tsx";
import { ChipsSection } from "../src/design/ChipsSection.tsx";
import { ColorPickerSection } from "../src/design/ColorPickerSection.tsx";
import { ColorsSection } from "../src/design/ColorsSection.tsx";
import { ControlsSection } from "../src/design/ControlsSection.tsx";
import { ConversationSection } from "../src/design/ConversationSection.tsx";
import { DialogSection } from "../src/design/DialogSection.tsx";
import { EmptySection } from "../src/design/EmptySection.tsx";
import { FieldsSection } from "../src/design/FieldsSection.tsx";
import { FileUploadSection } from "../src/design/FileUploadSection.tsx";
import { FormWizardSection } from "../src/design/FormWizardSection.tsx";
import { GlassSection } from "../src/design/GlassSection.tsx";
import { IconsSection } from "../src/design/IconsSection.tsx";
import { LightboxSection } from "../src/design/LightboxSection.tsx";
import { ListSection } from "../src/design/ListSection.tsx";
import { MediaSection } from "../src/design/MediaSection.tsx";
import { MenuSection } from "../src/design/MenuSection.tsx";
import { NavigationRailSection } from "../src/design/NavigationRailSection.tsx";
import { NavigationSection } from "../src/design/NavigationSection.tsx";
import { NewComponentsSection } from "../src/design/NewComponentsSection.tsx";
import { NumberFieldSection } from "../src/design/NumberFieldSection.tsx";
import { PinInputSection } from "../src/design/PinInputSection.tsx";
import { ProgressRingSection } from "../src/design/ProgressRingSection.tsx";
import { PullToRefreshSection } from "../src/design/PullToRefreshSection.tsx";
import { RatingSection } from "../src/design/RatingSection.tsx";
import { SelectionSection } from "../src/design/SelectionSection.tsx";
import { SidebarSection } from "../src/design/SidebarSection.tsx";
import { SizesSection } from "../src/design/SizesSection.tsx";
import { SkeletonSection } from "../src/design/SkeletonSection.tsx";
import { SortableListSection } from "../src/design/SortableListSection.tsx";
import { StepsSection } from "../src/design/StepsSection.tsx";
import { SwipeableRowSection } from "../src/design/SwipeableRowSection.tsx";
import { TabsSection } from "../src/design/TabsSection.tsx";
import { TextSection } from "../src/design/TextSection.tsx";
import { Tier1Section } from "../src/design/Tier1Section.tsx";
import { Tier2Section } from "../src/design/Tier2Section.tsx";
import { Tier3Section } from "../src/design/Tier3Section.tsx";
import { Tier4Section } from "../src/design/Tier4Section.tsx";
import { ToastSection } from "../src/design/ToastSection.tsx";
import { ToggleGroupSection } from "../src/design/ToggleGroupSection.tsx";
import { TourSection } from "../src/design/TourSection.tsx";
import { WheelPickerSection } from "../src/design/WheelPickerSection.tsx";
import { GlassPreview } from "../src/GlassPreview.tsx";

/** `?contrast=more` or `?contrast=standard` draws the screen at that contrast, whatever the system's. */
export default function DesignScreen() {
  const { contrast, locale, dir } = useLocalSearchParams<{
    contrast?: string;
    locale?: string;
    dir?: string;
  }>();
  const explicitDir = dir === "rtl" || dir === "ltr" ? dir : undefined;
  const resolvedDir = explicitDir ?? (locale ? directionForLocale(locale) : undefined);
  let content = <Design />;
  if (locale) {
    content = <Labels locale={locale}>{content}</Labels>;
  }
  if (resolvedDir) {
    content = <View style={{ flex: 1, direction: resolvedDir }}>{content}</View>;
  }
  return contrast === "more" || contrast === "standard" ? (
    <AcmeTheme contrast={contrast}>{content}</AcmeTheme>
  ) : (
    content
  );
}

function Design() {
  const styles = useStyles();
  const { motion } = useTheme();
  const colors = useColors();
  // Shown by the Selection, List and Accordion sections, which change it together.
  const [notifications, setNotifications] = useState(true);
  const params = useLocalSearchParams<{
    section?: string;
    glass?: string;
    autoscroll?: string;
    settle?: string;
    from?: string;
    sheet?: string;
    menu?: string;
    popover?: string;
    select?: string;
    datepicker?: string;
    daterange?: string;
    dialog?: string;
    toast?: string;
  }>();
  const from = Number(params.from ?? 1);
  const [sheet, setSheet] = useState(params.section !== "glass" && params.sheet === "1");
  const [dialog, setDialog] = useState(params.dialog === "1");
  const [toast, setToast] = useState(params.toast === "1");
  const [toastTone, setToastTone] = useState<ToastTone>("neutral");
  const [queued, setQueued] = useState<readonly QueuedToast[]>([]);

  const sections = [
    <ColorsSection key="colors" />,
    <CheckboxGroupSection key="checkbox-group" />,
    <NumberFieldSection key="number-field" />,
    <PinInputSection key="pin-input" />,
    <StepsSection key="steps" />,

    <TextSection key="text" />,
    <SizesSection key="sizes" />,
    <IconsSection key="icons" />,
    <ButtonsSection key="buttons" />,
    <FieldsSection key="fields" />,
    <FileUploadSection key="file-upload" />,
    <SelectionSection
      key="selection"
      notifications={notifications}
      onNotificationsChange={setNotifications}
    />,
    <ToggleGroupSection key="toggle-group" />,
    <ControlsSection
      key="controls"
      openSelect={params.select === "1"}
      openDatePicker={params.datepicker === "1"}
      openDateRange={params.daterange === "1"}
    />,
    <ChipsSection key="chips" />,
    <TabsSection key="tabs" />,
    <BadgesSection key="badges" />,
    <BannersSection key="banners" />,
    <RatingSection key="rating" />,
    <ColorPickerSection key="color-picker" />,
    <CarouselSection key="carousel" />,
    <ProgressRingSection key="progress-ring" />,
    <CardSection key="card" />,
    <MediaSection key="media" />,
    <ListSection
      key="list"
      notifications={notifications}
      onNotificationsChange={setNotifications}
    />,
    <NavigationSection key="navigation" onOpenSheet={() => setSheet(true)} />,
    <NavigationRailSection key="navigation-rail" />,
    <SidebarSection key="sidebar" />,
    <MenuSection key="menu" openMenu={params.menu === "1"} openPopover={params.popover === "1"} />,
    <DialogSection key="dialog" onOpenDialog={() => setDialog(true)} />,
    <NewComponentsSection key="extended-components" />,
    <Tier1Section key="tier1-components" />,
    <Tier2Section key="tier2-components" />,
    <ChartSection key="chart" />,
    <ConversationSection key="conversation" />,
    <Tier3Section key="tier3-components" />,
    <Tier4Section key="tier4-components" />,
    <AppShellSection key="app-shell" />,
    <SwipeableRowSection key="swipeable-row" />,
    <WheelPickerSection key="wheel-picker" />,
    <PullToRefreshSection key="pull-to-refresh" />,
    <SortableListSection key="sortable-list" />,
    <FormWizardSection key="form-wizard" />,
    <LightboxSection key="lightbox" />,
    <TourSection key="tour" />,
    <ToastSection
      key="toast"
      onOpenToast={(tone) => {
        setToastTone(tone);
        setToast(true);
      }}
      queued={queued}
      setQueued={setQueued}
    />,
    <SkeletonSection key="skeleton" />,
    <EmptySection key="empty" />,
    <AccordionSection
      key="accordion"
      notifications={notifications}
      onNotificationsChange={setNotifications}
    />,
    <GlassSection key="glass" />,
  ];

  // A key keeps pointing at its section when sections are added above it; a number does not.
  const start = sections.findIndex((section) => section.key === params.section);

  return (
    <View style={{ flex: 1, backgroundColor: colors.backgroundBase }}>
      <SafeAreaView edges={["bottom", "left", "right"]} style={styles.screen}>
        {/* The one screen with a navigation bar: it gives the way back to the app. */}
        <Stack.Screen
          options={{
            headerShown: true,
            title: "Design system",
            headerBackTitle: "App",
            headerStyle: { backgroundColor: colors.backgroundBase },
            headerTintColor: colors.textPrimary,
            headerShadowVisible: false,
          }}
        />
        {/* A tap on a button while the keyboard is up is that button's, not only the keyboard's. */}
        {params.section === "glass" || from === sections.length ? (
          <GlassPreview
            fullScreen
            tier={params.glass}
            autoscroll={params.autoscroll !== undefined}
            settle={params.settle === "1"}
            initiallyOpen={params.sheet === "1"}
          />
        ) : (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
            {sections.slice(start === -1 ? from - 1 : start)}
          </ScrollView>
        )}
        <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Share report">
          <Text tone="secondary">A sheet holds a short task and leaves the screen behind it.</Text>
          <Button variant="primary" label="Copy link" fullWidth onPress={() => setSheet(false)} />
          <Button label="Cancel" fullWidth onPress={() => setSheet(false)} />
        </BottomSheet>
        <Dialog
          open={dialog}
          onClose={() => setDialog(false)}
          title="Delete the report?"
          description="The report and its comments are removed for everyone. This cannot be undone."
          actions={
            <>
              <Button label="Cancel" onPress={() => setDialog(false)} />
              <Button variant="danger" label="Delete" onPress={() => setDialog(false)} />
            </>
          }
        />
      </SafeAreaView>
      {/* Outside the safe area view: the toast keeps clear of the screen's edges by itself. */}
      <Toast
        open={toast}
        onClose={() => setToast(false)}
        message="The report was archived."
        tone={toastTone}
        action={{ label: "Undo", onPress: () => {} }}
        // Opened by a script, it stays until the picture is taken.
        duration={params.toast === "1" ? 0 : motion.duration.toast}
      />
      <ToastQueue
        toasts={queued}
        onClose={(id) => setQueued((current) => current.filter((item) => item.id !== id))}
      />
    </View>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    screen: {
      flex: 1,
    },
    page: {
      padding: space[4],
      gap: space[8],
    },
  }),
);
