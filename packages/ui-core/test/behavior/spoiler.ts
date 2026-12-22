import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { wait } from "./helpers.ts";

const spoiler = (name: string) => page.getByRole("region", { name, exact: true });
const toggle = (name: string) => spoiler(name).getByRole("button");

export function describeSpoiler(mount: Mount) {
  describe("Spoiler", () => {
    test("shows the rest of its content, and cuts it off again", async () => {
      await mount("spoiler");
      const height = () => spoiler("Own").element().getBoundingClientRect().height;
      await expect.element(toggle("Own")).toHaveAttribute("aria-expanded", "false");
      await expect.element(toggle("Own")).toHaveTextContent("Show more");
      const cut = height();
      await toggle("Own").click();
      await expect.element(toggle("Own")).toHaveAttribute("aria-expanded", "true");
      expect(height()).toBeGreaterThan(cut * 1.5);
      await toggle("Own").click();
      await expect.element(toggle("Own")).toHaveTextContent("Show more");
      expect(height()).toBe(cut);
      await expect.element(toggle("Open")).toHaveTextContent("Show less");
    });

    test("content that fits has no toggle, and gets one once it is cut off", async () => {
      await mount("spoiler");
      await expect.element(toggle("Own")).toBeVisible();
      for (const name of ["Fits", "Fits open", "Changing"])
        await expect.element(toggle(name)).not.toBeInTheDocument();
      await page.getByRole("button", { name: "Write more" }).click();
      await expect.element(toggle("Changing")).toBeVisible();
    });

    test("one whose owner keeps it closed stays closed, and tells the owner", async () => {
      await mount("spoiler");
      await toggle("Kept").click();
      await expect.element(page.getByRole("status", { name: "Heard" })).toHaveTextContent("true");
      await wait(50);
      await expect.element(toggle("Kept")).toHaveAttribute("aria-expanded", "false");
    });
  });
}
