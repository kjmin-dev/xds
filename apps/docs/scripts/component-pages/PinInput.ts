import type { Component } from "../components.ts";

export const PinInputPage: Component = {
  name: "PinInput",
  slug: "pin-input",
  summary: "A fixed-length code that retains leading zeroes.",
  guidance: [
    "Use for short verification or recovery codes. Keep the value as a string, never a number.",
    "The default is six numeric characters. Alphanumeric codes preserve case; mask hides the text. Paste can fill the whole code.",
    "onComplete reports a user edit that fills all positions. The app decides whether and when to verify or submit it.",
    "Web clients draw individually named cells. Native clients use one editor to retain platform selection and IME; otp requests system autofill hints where available. GPUI has no system OTP integration.",
  ],
  example:
    'import { PinInput } from "@acme/ui";\n\n<PinInput label="Verification code" value={code} onChange={setCode}\n  length={6} onComplete={verifyCode} error={codeError} />',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required visible label and accessible name.",
    },
    {
      name: "description",
      type: "string",
      description: "Help under the field, replaced by error.",
    },
    {
      name: "error",
      type: "string",
      description: "An error explaining how to correct the value.",
    },
    {
      name: "disabled",
      type: "boolean",
      description: "Disables editing the code.",
    },
    {
      name: "value",
      type: "string",
      description: "Controlled code string, preserving leading zeroes.",
    },
    {
      name: "defaultValue",
      type: "string",
      description: "Initial uncontrolled code, restored on form reset.",
    },
    {
      name: "length",
      type: "number",
      description: "Integer from 1 to 32; defaults to 6.",
    },
    {
      name: "type",
      type: '"numeric" | "alphanumeric"',
      description: "Allowed characters; numeric is the default.",
    },
    {
      name: "mask",
      type: "boolean",
      description: "Hides entered characters.",
    },
    {
      name: "otp",
      type: "boolean",
      description: "Requests one-time-code autofill hints; defaults to true.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Reports edits to the code string.",
    },
    {
      name: "onComplete",
      type: "(value: string) => void",
      description: "Reports a user edit that fills every position.",
    },
    {
      name: "digitLabel",
      type: "string",
      description:
        "Web cell name template with `{index}` and `{length}`; defaults to Labels.pinDigit.",
    },
    {
      name: "name",
      type: "string",
      description: "Submits the joined code through one hidden form input.",
    },
  ],
  demo: "web",
  preview: "PinInput",
};
