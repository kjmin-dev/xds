import {
  arrowRight,
  bell,
  bookmark,
  chevronDown,
  cloudUpload,
  download,
  heart,
  pencil,
  plus,
  star,
} from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Button,
  type ButtonVariant,
  type ControlSize,
  type CustomButtonVariant,
  IconButton,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];
const SIZES: ControlSize[] = ["sm", "md", "lg"];

export function ButtonsSection({
  extraVariants = [],
}: {
  extraVariants?: readonly CustomButtonVariant[];
} = {}) {
  const layout = useLayout();
  const [starred, setStarred] = useState(true);
  const [liked, setLiked] = useState(true);
  const [muted, setMuted] = useState(true);
  return (
    <Section title="Buttons">
      {VARIANTS.map((variant) => (
        <View key={variant} style={layout.row}>
          {SIZES.map((buttonSize) => (
            <Button key={buttonSize} variant={variant} size={buttonSize} label="Save" />
          ))}
          <Button variant={variant} label="Off" disabled />
          <Button variant={variant} label="Saving" loading />
        </View>
      ))}
      {extraVariants.map((variant) => (
        <View key={variant.name} style={layout.row}>
          {SIZES.map((buttonSize) => (
            <Button key={buttonSize} variant={variant} size={buttonSize} label="Save" />
          ))}
          <Button variant={variant} label="Off" disabled />
          <Button variant={variant} label="Saving" loading />
        </View>
      ))}
      <Button variant="primary" label="Full width" fullWidth />
      <View style={layout.row}>
        <Button size="sm" iconStart={plus} label="New" />
        <Button variant="primary" iconEnd={arrowRight} label="Next" />
        <Button size="lg" iconStart={download} iconEnd={chevronDown} label="Export" />
        <Button variant="primary" iconStart={cloudUpload} label="Uploading" loading />
      </View>
      {/* Toggles: press them. The filled icon and the outline say "on", not the tint alone. */}
      <View style={layout.row}>
        <Button
          iconStart={star}
          label={starred ? "Starred" : "Star"}
          selected={starred}
          onPress={() => setStarred(!starred)}
        />
        <Button
          variant="ghost"
          iconStart={heart}
          label={liked ? "Liked" : "Like"}
          selected={liked}
          onPress={() => setLiked(!liked)}
        />
        <Button iconStart={bookmark} label="Saved" selected disabled />
      </View>
      {/* The same variants and sizes, holding only an icon. */}
      {VARIANTS.map((variant) => (
        <View key={variant} style={layout.row}>
          {SIZES.map((buttonSize) => (
            <IconButton
              key={buttonSize}
              variant={variant}
              size={buttonSize}
              icon={pencil}
              label={`Edit, ${buttonSize}`}
            />
          ))}
          <IconButton variant={variant} icon={pencil} label="Edit, disabled" disabled />
          <IconButton variant={variant} icon={pencil} label="Saving" loading />
        </View>
      ))}
      {extraVariants.map((variant) => (
        <View key={variant.name} style={layout.row}>
          {SIZES.map((buttonSize) => (
            <IconButton
              key={buttonSize}
              variant={variant}
              size={buttonSize}
              icon={pencil}
              label={`${variant.name}, ${buttonSize}`}
            />
          ))}
          <IconButton
            variant={variant}
            icon={pencil}
            label={`${variant.name}, disabled`}
            disabled
          />
          <IconButton variant={variant} icon={pencil} label={`${variant.name}, saving`} loading />
        </View>
      ))}
      <View style={layout.row}>
        <IconButton
          icon={bell}
          label="Mute notifications"
          selected={muted}
          onPress={() => setMuted(!muted)}
        />
        <IconButton
          variant="secondary"
          icon={star}
          label="Star"
          selected={starred}
          onPress={() => setStarred(!starred)}
        />
        <IconButton icon={bookmark} label="Saved" selected disabled />
      </View>
    </Section>
  );
}
