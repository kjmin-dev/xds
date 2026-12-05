import { bind, el, ui } from "../kit.ts";
export const pinInput = () => [
  el(
    "div",
    { class: "grid gap-6" },
    ui.PinInput({
      label: "Verification code",
      ...bind("pinCode"),
      description: "Enter the six-digit code.",
    }),
    ui.PinInput({ label: "Private code", defaultValue: "0123", length: 4, mask: true, otp: false }),
    ui.PinInput({
      label: "Recovery code",
      defaultValue: "A0B1",
      length: 4,
      type: "alphanumeric",
      error: "This code has expired.",
    }),
    ui.PinInput({ label: "Locked code", value: "123456", disabled: true }),
  ),
];
