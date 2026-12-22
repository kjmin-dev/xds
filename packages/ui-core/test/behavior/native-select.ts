import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { wait } from "./helpers.ts";

const select = (name: string) => page.getByRole("combobox", { name });
const status = (name: string) => page.getByRole("status", { name });

export function describeNativeSelect(mount: Mount) {
  describe("NativeSelect", () => {
    test("reports a choice, and keeps its own without a value", async () => {
      await mount("native-select");
      await expect.element(select("Role")).toHaveValue("member");
      await select("Role").selectOptions("admin");
      await expect.element(status("Role chosen")).toHaveTextContent("admin");
      await expect.element(select("Role")).toHaveValue("admin");
      await expect.element(select("Own")).toHaveDisplayValue("Choose a role");
      await select("Own").selectOptions("member");
      await expect.element(status("Own chosen")).toHaveTextContent("member");
      await expect.element(select("Own")).toHaveValue("member");
      // The first option that can be chosen, as the browser shows it.
      await expect.element(select("First")).toHaveValue("admin");
    });

    test("shows the value its owner keeps, and its default after a reset", async () => {
      await mount("native-select");
      await select("Kept").selectOptions("member");
      await expect.element(select("Kept")).toHaveValue("admin");
      await select("Own").selectOptions("member");
      await select("First").selectOptions("member");
      (document.getElementById("roles") as HTMLFormElement).reset();
      await wait(50);
      await expect.element(select("Own")).toHaveDisplayValue("Choose a role");
      await expect.element(select("First")).toHaveValue("admin");
      await expect.element(select("Role")).toHaveValue("member");
    });

    test("an error is announced and describes the select", async () => {
      await mount("native-select");
      await expect.element(select("Wrong")).toHaveAttribute("aria-invalid", "true");
      await expect.element(select("Wrong")).toHaveAccessibleDescription("Choose another role.");
    });
  });
}
