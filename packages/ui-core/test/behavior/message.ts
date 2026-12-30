import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeMessage(mount: Mount) {
  describe("Message", () => {
    test("its text is selected", async () => {
      // behavior: Message.selectsText
      await mount("message");
      const text = document.querySelector(".acme-message__content");
      const selection = getSelection();
      selection?.selectAllChildren(text as Element);
      expect(selection?.toString().trim()).toBe(text?.textContent.trim());
      expect(selection?.toString()).not.toBe("");
      expect(getComputedStyle(text as Element).userSelect).not.toBe("none");
      selection?.removeAllRanges();
    });

    test("goes through its branches and takes feedback", async () => {
      await mount("message");
      await expect.element(page.getByText("Step 1 of 2")).toBeInTheDocument();
      await page.getByRole("button", { name: "Next branch" }).click();
      await expect.element(page.getByText("2 / 2")).toBeVisible();
      await expect.element(page.getByText("Step 2 of 2")).toBeInTheDocument();
      const next = page.getByRole("button", { name: "Next branch" });
      await expect.element(next).toHaveAttribute("aria-disabled", "true");
      const helpful = page.getByRole("button", { name: "Helpful", exact: true });
      await helpful.click();
      await expect.element(helpful).toHaveAttribute("aria-pressed", "true");
    });

    test("the button of a branch at an end keeps the focus, and does nothing", async () => {
      await mount("message");
      const button = (name: string) => page.getByRole("button", { name });
      await expect.element(button("Previous branch")).toHaveAttribute("aria-disabled", "true");
      (button("Next branch").element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("2 / 2")).toBeVisible();
      await expect.element(button("Next branch")).toHaveAttribute("aria-disabled", "true");
      await expect.element(button("Next branch")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("2 / 2")).toBeVisible();
      await expect.element(button("Previous branch")).not.toHaveAttribute("aria-disabled");
    });

    test("without an author, is from what the labels call its role", async () => {
      await mount("message");
      await expect.element(page.getByText("어시스턴트")).toBeVisible();
    });

    // behavior: Message.animatesStreaming
    test("its cursor pulses while it streams, and stays still under reduced motion", async () => {
      await mount("message");
      const cursor = () => document.querySelector('#arriving [aria-hidden="true"]');
      await expect.poll(cursor).not.toBeNull();
      const pulse = () => cursor()?.getAnimations() ?? [];
      expect(pulse().map(({ playState }) => playState)).toEqual(["running"]);
      const effect = pulse()[0]?.effect;
      if (!(effect instanceof KeyframeEffect)) throw new Error("the cursor has no keyframes");
      expect(effect.getKeyframes()[0]).toHaveProperty("opacity");
      document.documentElement.dataset.motion = "reduced";
      try {
        expect(pulse()).toEqual([]);
        expect(getComputedStyle(cursor() as Element).opacity).toBe("1");
      } finally {
        delete document.documentElement.dataset.motion;
      }
      await page.getByRole("button", { name: "Finish" }).click();
      await expect.poll(cursor).toBeNull();
    });

    const inside = (id: string, selector: string) => [
      ...(document.getElementById(id)?.querySelectorAll<HTMLElement>(selector) ?? []),
    ];
    const texts = (id: string, selector: string) =>
      inside(id, selector).map((element) => element.textContent.trim());

    test("in Markdown each block and mark is the element it stands for", async () => {
      // behavior: Message.drawsMarkdown
      await mount("message-markdown");
      await expect.element(page.getByRole("heading", { name: "What failed" })).toBeVisible();
      expect(texts("whole", "strong")).toEqual(["failed"]);
      expect(texts("whole", "s")).toEqual(["Tuesday"]);
      expect(texts("whole", "ol > li")).toHaveLength(2);
      expect(texts("whole", "ol > li > ul > li")).toEqual(["in Safari"]);
      expect(texts("whole", "blockquote")).toEqual(["Try it again."]);
      expect(texts("whole", ".acme-code-block pre")).toEqual(["pnpm test"]);
      expect(texts("whole", "table td")).toEqual(["build", "12"]);
      expect(inside("whole", "hr")).toHaveLength(1);
      // The spaces are the message's own, and HTML in it is text.
      expect(document.getElementById("whole")?.textContent).toContain(
        "Two checks failed in the web suite:",
      );
      expect(inside("whole", "img")).toHaveLength(0);
      expect(document.getElementById("whole")?.textContent).toContain("<img src=x>");
      expect(document.getElementById("plain")?.textContent).toContain("**as** written");
    });

    test("a link opens a safe address alone, in the app where it asks for it", async () => {
      // behavior: Message.opensSafeLinks
      await mount("message-markdown");
      const links = inside("whole", "a") as HTMLAnchorElement[];
      expect(links.map((link) => [link.textContent, link.href])).toEqual([
        ["the web suite", "https://xds.dev/runs/1"],
        ["A chart", "https://xds.dev/chart.png"],
      ]);
      for (const link of links) {
        expect([link.target, link.rel]).toEqual(["_blank", "noopener noreferrer"]);
      }
      await page.getByRole("link", { name: "the web suite" }).click();
      await expect.element(page.getByText("Opened: https://xds.dev/runs/1")).toBeVisible();
    });

    test("what has come stays as more of it does, with the cursor at its end", async () => {
      // behavior: Message.drawsMarkdown
      await mount("message-markdown");
      const more = page.getByRole("button", { name: "More" });
      const heading = inside("arriving", "h3")[0];
      const cursors = () =>
        inside("arriving", ".acme-message__cursor").map((one) => one.parentElement);
      // A mark that is still open is text.
      expect(texts("arriving", "li")).toEqual(["Read the **first"]);
      expect(cursors()).toEqual(inside("arriving", "li p"));
      getSelection()?.selectAllChildren(heading as Element);
      await more.click();
      await expect.poll(() => texts("arriving", "li strong")).toEqual(["first"]);
      await more.click();
      await expect.poll(() => texts("arriving", "li")).toHaveLength(2);
      expect(cursors()).toEqual(inside("arriving", "li:last-child p"));
      await more.click();
      await expect.poll(() => texts("arriving", ".acme-code-block pre")).toEqual(["const"]);
      // After code the cursor has a line of its own.
      expect(cursors()).toHaveLength(1);
      expect(cursors()[0]?.closest(".acme-code-block")).toBeNull();
      expect(inside("arriving", "h3")[0]).toBe(heading);
      expect(heading?.isConnected).toBe(true);
      expect(getSelection()?.toString().trim()).toBe("Plan");
    });
  });
}
