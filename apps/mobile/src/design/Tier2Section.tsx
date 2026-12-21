import { BarList, Chart, Tracker } from "@acme/ui-native";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

export function Tier2Section() {
  return (
    <Section title="Data Visualization">
      <View style={styles.stack}>
        <BarList
          label="Traffic sources"
          sort
          items={[
            { id: "direct", label: "Direct", value: 456, formattedValue: "456" },
            { id: "search", label: "Search", value: 320, formattedValue: "320" },
            { id: "referral", label: "Referral", value: 184, formattedValue: "184" },
          ]}
        />
        <Chart
          label="Revenue trend"
          variant="line"
          categories={["Jan", "Feb", "Mar", "Apr"]}
          series={[
            { id: "rev", label: "Revenue", data: [24, 38, 32, 48] },
            { id: "cost", label: "Cost", data: [18, 22, 20, 28] },
          ]}
          height={180}
        />
        <Tracker
          label="API uptime"
          segments={[
            { id: "1", tone: "success", label: "Operational" },
            { id: "2", tone: "success", label: "Operational" },
            { id: "3", tone: "warning", label: "Degraded" },
            { id: "4", tone: "danger", label: "Outage" },
            { id: "5", tone: "info", label: "Maintenance" },
            { id: "6", tone: "empty", label: "No data" },
          ]}
        />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
});
