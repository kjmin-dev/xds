import {
  // keep-sorted start case=no ignore_prefixes=type
  Banner,
  type BannerTone,
  Button,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

const BANNER_TONES: BannerTone[] = ["info", "success", "warning", "danger"];

export function BannersSection() {
  const [bannerShown, setBannerShown] = useState(true);
  return (
    <Section title="Banners">
      {BANNER_TONES.map((tone) => (
        <Banner key={tone} tone={tone} title={tone}>
          Your changes are saved on this device.
        </Banner>
      ))}
      {bannerShown ? (
        <Banner
          tone="info"
          title="A new version is ready"
          action={{ label: "Restart now", onPress: () => {} }}
          onDismiss={() => setBannerShown(false)}
          dismissLabel="Dismiss the update notice"
        >
          Restart the app to get it.
        </Banner>
      ) : (
        <Button label="Show the dismissed banner" onPress={() => setBannerShown(true)} />
      )}
      <Banner tone="warning" onDismiss={() => {}}>
        You are offline.
      </Banner>
    </Section>
  );
}
