import { eye, eyeOff, lock, messageSquare, search, tag } from "@acme/tokens/icons";
import { bind, el, keep, toggle, ui } from "../kit.ts";

export const textFields = () => [
  el(
    "div",
    { class: "grid gap-4 sm:grid-cols-2" },
    ui.TextField({
      label: "Email",
      placeholder: "name@example.com",
      description: "We send the sign-in code to this address.",
      ...bind("email"),
    }),
    ui.TextField({ label: "Project name", value: "Weekly report", onChange: keep, required: true }),
    ui.TextField({
      label: "Sign-in code",
      value: "12345",
      onChange: keep,
      error: "That code is wrong or has expired.",
    }),
    ui.TextField({ label: "Organization", value: "Acme Inc.", onChange: keep, disabled: true }),
    ui.TextField({
      label: "Workspace ID",
      description: "Read-only, to select and copy.",
      value: "ws-7f3a9",
      onChange: keep,
      readOnly: true,
    }),
    ui.TextField({
      label: "Search",
      placeholder: "Projects, people, files",
      leading: ui.Icon({ icon: search, size: "sm" }),
      ...bind("query"),
    }),
    ui.TextField({
      label: "Weight",
      inputMode: "decimal",
      value: "72.5",
      onChange: keep,
      trailing: ui.Text({ variant: "detail", tone: "inherit", as: "span" }, "kg"),
    }),
    ui.TextField({
      label: "Password",
      secure: (state) => !state.revealed,
      leading: ui.Icon({ icon: lock, size: "sm" }),
      trailing: ui.Button({
        variant: "ghost",
        size: "sm",
        iconStart: (state) => (state.revealed ? eyeOff : eye),
        "aria-label": (state) => (state.revealed ? "Hide the password" : "Show the password"),
        onPress: toggle("revealed"),
      }),
      ...bind("secret"),
    }),
    ui.TextField({
      label: "Promo code",
      leading: ui.Icon({ icon: tag, size: "sm" }),
      value: "SPRING",
      onChange: keep,
      error: "That code has expired.",
    }),
    ui.TextField({ label: "Notes", multiline: true, ...bind("notes") }),
    ui.TextField({
      label: "Bio",
      description: "Shown on your profile.",
      multiline: true,
      maxLength: 80,
      ...bind("bio"),
    }),
    ui.TextField({
      label: "Message",
      placeholder: "Write a reply",
      multiline: true,
      rows: 2,
      leading: ui.Icon({ icon: messageSquare, size: "sm" }),
      value: "",
      onChange: keep,
    }),
    ui.TextField({
      label: "Display name",
      maxLength: 12,
      value: "Ada Lovelace",
      onChange: keep,
      error: "Use 12 characters or fewer, without spaces.",
    }),
  ),
  el(
    "div",
    { class: "grid gap-4 sm:grid-cols-2" },
    ui.SearchField({
      label: "Search projects",
      placeholder: "Search projects",
      ...bind("search"),
      onSubmit: (_, submitted) => ({ submitted }),
    }),
    ui.SearchField({ label: "Search people", value: "Ada Lovelace", onChange: keep }),
    ui.SearchField({
      label: "Search files",
      placeholder: "Unavailable offline",
      value: "",
      onChange: keep,
      disabled: true,
    }),
    ui.Text({ variant: "detail", tone: "secondary", as: "span", class: "self-center" }, (state) =>
      state.submitted ? `Searched for “${state.submitted}”.` : "Enter searches, Escape clears.",
    ),
  ),
];
