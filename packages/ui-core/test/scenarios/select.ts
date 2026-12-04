import { builder, type Screen } from "../../src/preview/model.ts";

export const PLANS = [
  { value: "free", label: "Free", description: "Up to 3 projects" },
  { value: "team", label: "Team", description: "Up to 20 people" },
  { value: "business", label: "Business", description: "Single sign-on and audit logs" },
] as const;

export const COUNTRIES = ["Canada", "France", "Germany", "Japan", "Korea"].map((label) => ({
  value: label.toLowerCase(),
  label,
}));

export const COUNTRY_PLACEHOLDER = "Choose a country";

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday"].map((label) => ({
  value: label.slice(0, 3).toLowerCase(),
  label,
}));

export function select(): Screen {
  const { ui, el, bind, screen } = builder<{
    plan: string;
    country: string | undefined;
    days: readonly string[];
  }>();
  return screen({ plan: "team", country: undefined, days: ["mon", "thu"] }, [
    ui.Select({ label: "Plan", options: PLANS, ...bind("plan") }),
    ui.Select({
      label: "Country",
      placeholder: COUNTRY_PLACEHOLDER,
      options: COUNTRIES,
      ...bind("country"),
    }),
    ui.Select({
      label: "Reminder days",
      options: WEEKDAYS,
      multiple: true,
      values: (state) => state.days,
      onValuesChange: (_, days) => ({ days }),
    }),
    // What the app is given, in the order it is given.
    el("p", {}, "Days: ", (state) => state.days.join(" ")),
  ]);
}
