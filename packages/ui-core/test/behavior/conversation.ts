import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { wait } from "./helpers.ts";

/** Two frames: a feed settles before the browser paints, and a scroll is told of in the next. */
const painted = async () => {
  for (let frame = 0; frame < 3; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
};

const press = async (name: string) => {
  await page.getByRole("button", { name, exact: true }).click();
  await painted();
};

const log = (name: string) => page.getByRole("log", { name });
const left = (feed: Element) => feed.scrollHeight - feed.clientHeight - feed.scrollTop;
const jump = () => page.getByRole("button", { name: "Jump to latest" });

const scrollBy = async (feed: Element, distance: number) => {
  feed.scrollTop += distance;
  await painted();
};

/** The rows of a long feed that are on the page. */
const rows = (feed: Element) => [...feed.querySelectorAll<HTMLElement>("[data-index]")];

const name = (row: Element) => row.querySelector("article span")?.textContent?.trim() ?? "";

/** The first message in view, and how far under the feed's top its own is. */
const firstInView = (feed: Element) => {
  const { top } = feed.getBoundingClientRect();
  const row = rows(feed).find((each) => each.getBoundingClientRect().bottom > top);
  if (!row) throw new Error("no message in view");
  return { name: name(row), under: row.getBoundingClientRect().top - top };
};

/** How far under the feed's top the message of this name is. */
const under = (feed: Element, wanted: string) => {
  const row = rows(feed).find((each) => name(each) === wanted);
  if (!row) throw new Error(`${wanted} is not drawn`);
  return row.getBoundingClientRect().top - feed.getBoundingClientRect().top;
};

/** The feed's padding, and the pixel within which a browser rounds the scroll to its end. */
const EDGE = 16 + 1;

/** Whether the feed shows messages from its top edge to its bottom one. */
const isFilled = (feed: Element) => {
  const { top, bottom } = feed.getBoundingClientRect();
  const drawn = rows(feed).map((row) => row.getBoundingClientRect());
  return (drawn[0]?.top ?? Infinity) <= top + EDGE && (drawn.at(-1)?.bottom ?? 0) >= bottom - EDGE;
};

export function describeConversation(mount: Mount) {
  describe("Conversation", () => {
    // behavior: Conversation.sticksToBottom
    test("stays at its end as messages grow and arrive, though nothing streams", async () => {
      await mount("conversation");
      await painted();
      const feed = log("Chat log").element();
      expect(feed.scrollHeight).toBeGreaterThan(2 * feed.clientHeight);
      expect(left(feed)).toBeLessThanOrEqual(1);
      await press("Say more");
      expect(left(feed)).toBeLessThanOrEqual(1);
      await press("Ask more");
      expect(left(feed)).toBeLessThanOrEqual(1);
      await expect.element(page.getByText("One more question.")).toBeVisible();
      await expect.element(jump()).not.toBeInTheDocument();
      await expect.element(page.getByRole("status", { name: "Told" })).toHaveTextContent("");
    });

    // behavior: Conversation.releasesOnScrollUp
    test("a short scroll up lets go of the end, and what arrives moves nothing", async () => {
      await mount("conversation");
      await painted();
      const feed = log("Chat log").element();
      const end = feed.scrollTop;
      await userEvent.wheel(feed, { delta: { y: -12 } });
      // The feed lets go at the first pixels, and WebKit may take the wheel's twelve over two frames.
      await expect.poll(() => Math.round(end - feed.scrollTop)).toBe(12);
      await expect.element(jump()).toBeVisible();
      await expect.element(page.getByRole("status", { name: "Told" })).toHaveTextContent("false");
      const read = page.getByText(/^Question 8/).element();
      const before = read.getBoundingClientRect().top;
      const { scrollTop } = feed;
      await press("Say more");
      await press("Ask more");
      expect(feed.scrollTop).toBe(scrollTop);
      expect(read.getBoundingClientRect().top).toBe(before);
      // Back down by hand, and it follows again.
      await scrollBy(feed, 10_000);
      await expect.element(jump()).not.toBeInTheDocument();
      await press("Say more");
      expect(left(feed)).toBeLessThanOrEqual(1);
      await expect
        .element(page.getByRole("status", { name: "Told" }))
        .toHaveTextContent("false true");
    });

    // behavior: Conversation.jumpsToLatest
    test("the jump control goes to the end, follows again and tells the app", async () => {
      await mount("conversation");
      await painted();
      const feed = log("Chat log").element();
      await scrollBy(feed, -200);
      // With the keyboard: a click gives a button no focus in Safari.
      (jump().element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(jump()).not.toBeInTheDocument();
      expect(left(feed)).toBeLessThanOrEqual(1);
      await expect.element(page.getByRole("status", { name: "Jumps" })).toHaveTextContent("1");
      // The control is gone, and the keyboard is in the feed and not at the top of the page.
      expect(document.activeElement).toBe(feed);
      await press("Say more");
      expect(left(feed)).toBeLessThanOrEqual(1);
    });

    test("the app's word for whether it is at its end wins, and it is told of the scroll", async () => {
      await mount("conversation-controlled");
      await painted();
      const feed = log("Kept chat").element();
      const told = page.getByRole("status", { name: "Told" });
      expect(feed.scrollTop).toBe(0);
      await expect.element(jump()).toBeVisible();
      await expect.element(told).toMatchTextContent(/^false$/);
      await press("Follow");
      expect(left(feed)).toBeLessThanOrEqual(1);
      await expect.element(jump()).not.toBeInTheDocument();
      await expect.element(told).toHaveTextContent("false true");
      // The app goes on following, so what arrives brings the reader back.
      await scrollBy(feed, -100);
      await expect.element(told).toHaveTextContent("false true false");
      await press("Say more");
      expect(left(feed)).toBeLessThanOrEqual(1);
    });

    // behavior: Conversation.windowsLongFeed
    test("a feed of a thousand messages draws those near the view, and opens on the last", async () => {
      await mount("conversation-long");
      await painted();
      const feed = log("Long chat").element();
      expect(isFilled(feed)).toBe(true);
      expect(rows(feed).length).toBeLessThan(40);
      expect(left(feed)).toBeLessThanOrEqual(1);
      expect(rows(feed).map(name).at(-1)).toBe("No. 999");
      await press("Say more");
      await press("Ask more");
      expect(left(feed)).toBeLessThanOrEqual(1);
      expect(rows(feed).map(name).at(-1)).toBe("No. 1000");
      // To its first message, and back with the control.
      feed.scrollTop = 0;
      await painted();
      expect(rows(feed).map(name)[0]).toBe("No. 0");
      expect(rows(feed).length).toBeLessThan(40);
      expect(feed.scrollTop).toBe(0);
      expect(isFilled(feed)).toBe(true);
      await jump().click();
      await painted();
      expect(left(feed)).toBeLessThanOrEqual(1);
      expect(rows(feed).map(name).at(-1)).toBe("No. 1000");
    });

    test("messages whose height becomes known above the view do not move the one being read", async () => {
      await mount("conversation-long");
      await painted();
      const feed = log("Long chat").element();
      for (let step = 0; step < 25; step += 1) {
        const read = firstInView(feed);
        await scrollBy(feed, -90);
        // What was read moved as far as the scroll did, and nothing else moved it.
        expect(Math.abs(under(feed, read.name) - read.under - 90)).toBeLessThanOrEqual(1);
        expect(isFilled(feed)).toBe(true);
      }
      const read = firstInView(feed);
      await press("Say more");
      expect(Math.abs(under(feed, read.name) - read.under)).toBeLessThanOrEqual(1);
    });

    test("a scroll by more than the messages drawn above moves by just that much", async () => {
      await mount("conversation-long");
      await painted();
      const feed = log("Long chat").element();
      for (let step = 1; step <= 10; step += 1) {
        await scrollBy(feed, -430);
        // What is under the view has been measured, so its height says how far the feed went.
        expect(Math.abs(left(feed) - 430 * step)).toBeLessThanOrEqual(2);
        expect(isFilled(feed)).toBe(true);
      }
    });

    test("a feed that was narrow for a while still shows the message being read", async () => {
      await mount("conversation-long");
      await painted();
      const feed = log("Long chat").element();
      await scrollBy(feed, -120);
      const read = firstInView(feed);
      const box = feed.parentElement?.parentElement;
      if (!box) throw new Error("the feed has no box");
      // Its messages wrap into far more lines, and then lose them all at once.
      box.style.width = "80px";
      await painted();
      box.style.width = "";
      // The browser moves the scroll to where the content now ends, and may tell of that before the
      // feed hears of its size.
      expect(left(feed)).toBeLessThanOrEqual(1);
      feed.dispatchEvent(new Event("scroll"));
      await painted();
      expect(firstInView(feed).name).toBe(read.name);
      expect(isFilled(feed)).toBe(true);
      await expect.element(jump()).toBeVisible();
    });

    test("a feed of another width forgets how tall its messages were", async () => {
      await mount("conversation-long");
      await painted();
      const feed = log("Long chat").element();
      const box = feed.parentElement?.parentElement;
      if (!box) throw new Error("the feed has no box");
      // Narrow, the messages above are measured many times as tall as they are when it is wide.
      box.style.width = "80px";
      await painted();
      for (let step = 0; step < 25; step += 1) await scrollBy(feed, -200);
      await jump().click();
      await painted();
      box.style.width = "";
      await painted();
      expect(left(feed)).toBeLessThanOrEqual(1);
      // Far past the messages drawn, into those above.
      await scrollBy(feed, -1000);
      expect(left(feed)).toBeGreaterThan(500);
      expect(isFilled(feed)).toBe(true);
      await expect.element(jump()).toBeVisible();
    });

    test("the message being read stays in view in every frame of a change of width", async () => {
      await mount("conversation-long");
      await painted();
      const feed = log("Long chat").element();
      await scrollBy(feed, -500);
      const read = firstInView(feed);
      const box = feed.parentElement?.parentElement;
      if (!box) throw new Error("the feed has no box");
      const seen = new Set<string>();
      for (const width of ["80px", ""]) {
        box.style.width = width;
        for (let frame = 0; frame < 4; frame += 1) {
          // A frame starts with what the one before it painted.
          await new Promise((resolve) => requestAnimationFrame(resolve));
          if (frame > 0) seen.add(firstInView(feed).name);
        }
      }
      expect([...seen]).toEqual([read.name]);
    });

    test("earlier messages come in above the one being read, which stays", async () => {
      await mount("conversation-long");
      await painted();
      const feed = log("Long chat").element();
      feed.scrollTop = 0;
      await painted();
      await press("Load earlier");
      expect(Math.abs(under(feed, "No. 0") - 16)).toBeLessThanOrEqual(1);
      await scrollBy(feed, -60);
      expect(firstInView(feed).name).toMatch(/^No\. -/);
      expect(isFilled(feed)).toBe(true);
    });

    test("announces what arrives at its end, and not the old messages a scroll draws", async () => {
      await mount("conversation-long");
      const feed = log("Long chat").element();
      await expect.element(log("Long chat")).toHaveAttribute("aria-live", "polite");
      await scrollBy(feed, -400);
      expect(feed.getAttribute("aria-live")).toBe("off");
      await jump().click();
      await painted();
      // The last messages are drawn anew, and the reader has heard them.
      expect(feed.getAttribute("aria-live")).toBe("off");
      await expect.element(log("Long chat")).toHaveAttribute("aria-live", "polite");
    });

    test("the keyboard stays in the feed when the message it was on is no longer drawn", async () => {
      await mount("conversation-long");
      await painted();
      const feed = log("Long chat").element();
      // WebKit scrolls to what is focused in its next frame, which would undo the scroll below.
      const open = page.getByRole("button", { name: "Open 999" }).element();
      open.focus({ preventScroll: true });
      feed.scrollTop = 0;
      await painted();
      await wait(50);
      await expect.element(open).not.toBeInTheDocument();
      expect(document.activeElement).toBe(feed);
    });

    test("says so when there are no messages", async () => {
      await mount("conversation");
      const empty = log("New chat").getByText("Ask a question to begin.");
      await expect.element(empty).toBeVisible();
    });

    test("says so for a list that turns out empty, until a message is there", async () => {
      await mount("conversation-empty");
      const empty = (label: string) => log(label).getByText("Nothing here yet.");
      for (const label of ["Empty list", "Empty long feed"]) {
        await expect.element(empty(label)).toBeVisible();
      }
      await press("Ask or clear");
      await expect.element(log("Empty list").getByText("Second")).toBeVisible();
      await expect.element(log("Empty long feed").getByText("Only")).toBeVisible();
      for (const label of ["Empty list", "Empty long feed"]) {
        await expect.element(empty(label)).not.toBeVisible();
      }
      await press("Ask or clear");
      for (const label of ["Empty list", "Empty long feed"]) {
        await expect.element(empty(label)).toBeVisible();
      }
    });
  });
}
