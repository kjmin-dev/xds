import { Button, ListRow, PullToRefresh, TopBar, useColors } from "@acme/ui-native";
import { useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Section } from "./Section.tsx";

const ROWS = ["Inbox", "Drafts", "Sent", "Archive", "Spam", "Trash", "Snoozed", "Starred"];

/** In a screen of its own: inside a page that scrolls, a pull at the top is the page's. */
export function PullToRefreshSection() {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [times, setTimes] = useState(0);
  return (
    <Section title="PullToRefresh">
      <Button label="Open a list to pull" onPress={() => setOpen(true)} />
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaProvider>
          <SafeAreaView style={[styles.screen, { backgroundColor: colors.backgroundBase }]}>
            <TopBar title={`Refreshed ${times} times`} onBack={() => setOpen(false)} />
            <View style={styles.screen}>
              <PullToRefresh
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  setTimes((n) => n + 1);
                  setTimeout(() => setRefreshing(false), 1200);
                }}
              >
                {ROWS.map((name) => (
                  <ListRow key={name} title={name} />
                ))}
              </PullToRefresh>
            </View>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </Section>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
