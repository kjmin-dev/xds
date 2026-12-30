import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { wait } from "./helpers.ts";

const list = () => page.getByRole("list", { name: "Priority" });
const rows = () => [...list().element().children] as HTMLElement[];
const row = (label: string) => {
  const found = rows().find((each) => each.textContent?.trim().startsWith(label));
  if (!found) throw new Error(`no row ${label}`);
  return found;
};
const handle = (label: string) =>
  row(label).querySelector(".acme-sortable-list__handle") as HTMLElement;
const status = (name: string) => page.getByRole("status", { name });
const move = (direction: "up" | "down", label: string) =>
  list().getByRole("button", { name: `Move ${direction} ${label}`, exact: true });
const middle = (element: Element) => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

/** Presses a handle and moves it by `by` pixels, as a pointer the browser does not know of. */
function grab(label: string, by: number, target = handle(label)) {
  const { x, y } = middle(target);
  const at = (type: string, clientY: number) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 7,
        pointerType: "touch",
        isPrimary: true,
        clientX: x,
        clientY,
      }),
    );
  // The browser refuses to capture a pointer that is not down.
  const capture = vi.spyOn(target, "setPointerCapture").mockImplementation(() => {});
  at("pointerdown", y);
  at("pointermove", y + by);
  capture.mockRestore();
  return { release: () => at("pointerup", y + by), cancel: () => at("pointercancel", y + by) };
}

export function describeSortableList(mount: Mount) {
  describe("SortableList", () => {
    // behavior: SortableList.dragsToReorder
    test("a row dragged by its handle goes among the others, and the order is told once", async () => {
      await mount("sortable-list");
      await userEvent.dragAndDrop(handle("Alpha"), row("Delta"));
      // The disabled row keeps the third place, and the others go around it.
      await expect.element(status("Order")).toHaveTextContent("beta gamma fixed delta alpha");
      await expect.element(status("Reports")).toHaveTextContent("1");
      await userEvent.dragAndDrop(handle("Alpha"), row("Beta"));
      await expect.element(status("Order")).toHaveTextContent("alpha beta fixed gamma delta");
      await expect.element(status("Reports")).toHaveTextContent("2");
      expect(list().element().hasAttribute("data-sorting")).toBe(false);
    });

    test("the others make room during the drag, and nothing is told before the release", async () => {
      await mount("sortable-list");
      const tops = () =>
        Object.fromEntries(rows().map((each) => [each.dataset.value, middle(each).y]));
      const before = tops();
      const { height } = row("Alpha").getBoundingClientRect();
      const drag = grab("Alpha", middle(row("Beta")).y - middle(row("Alpha")).y + 4);
      await wait(200);
      const during = tops();
      expect(during.beta).toBeLessThan((before.beta ?? 0) - height / 2);
      expect(during.fixed).toBe(before.fixed);
      expect(during.gamma).toBe(before.gamma);
      await expect.element(status("Reports")).toHaveTextContent("0");
      drag.release();
      await expect.element(status("Order")).toHaveTextContent("beta alpha fixed gamma delta");
      await expect.element(status("Reports")).toHaveTextContent("1");
    });

    test("Escape and a cancelled gesture put the row back and report nothing", async () => {
      await mount("sortable-list");
      const drag = grab("Alpha", 200);
      await userEvent.keyboard("{Escape}");
      drag.release();
      grab("Beta", 200).cancel();
      await wait(250);
      await expect.element(status("Reports")).toHaveTextContent("0");
      expect(rows().map((each) => each.style.translate)).toEqual(["", "", "", "", ""]);
      expect(list().element().hasAttribute("data-sorting")).toBe(false);
    });

    test("a drag ends when its row leaves the page, and Escape is the page's again", async () => {
      await mount("sortable-list");
      const leaving = page.getByRole("list", { name: "Leaving" });
      const target = leaving.element().querySelector<HTMLElement>(".acme-sortable-list__handle");
      if (!target) throw new Error("no handle");
      grab("", 200, target);
      (page.getByRole("button", { name: "Take away" }).element() as HTMLElement).click();
      await expect.element(leaving).not.toBeInTheDocument();
      await wait(100);
      const frames = vi.spyOn(window, "requestAnimationFrame");
      await wait(100);
      expect(frames).not.toHaveBeenCalled();
      frames.mockRestore();
      const escape = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      });
      expect(document.body.dispatchEvent(escape)).toBe(true);
    });

    test("a disabled row is not dragged, nor any row of a disabled list", async () => {
      await mount("sortable-list");
      await userEvent.dragAndDrop(handle("Fixed"), row("Alpha"));
      expect(rows().some((each) => each.style.translate !== "")).toBe(false);
      await expect.element(status("Reports")).toHaveTextContent("0");
      const locked = page.getByRole("list", { name: "Locked" });
      for (const button of locked.getByRole("button").elements())
        expect((button as HTMLButtonElement).disabled).toBe(true);
    });

    test("a drag held at the edge of a box that scrolls scrolls it", async () => {
      await mount("sortable-list");
      const scroller = document.getElementById("scroller") as HTMLElement;
      scroller.style.height = "120px";
      const end = scroller.scrollHeight - scroller.clientHeight;
      const box = scroller.getBoundingClientRect();
      const drag = grab("Alpha", box.bottom - 4 - middle(handle("Alpha")).y);
      await expect.poll(() => scroller.scrollTop).toBeGreaterThan(end - 1);
      drag.release();
      await expect.element(status("Order")).toHaveTextContent("beta gamma fixed delta alpha");
    });

    // behavior: SortableList.movesWithButtons
    test("the buttons move a row past a disabled one, and the focus stays with it", async () => {
      await mount("sortable-list");
      await expect.element(move("up", "Alpha")).toBeDisabled();
      await expect.element(move("down", "Delta")).toBeDisabled();
      (move("down", "Alpha").element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(status("Order")).toHaveTextContent("beta alpha fixed gamma delta");
      await expect.element(move("down", "Alpha")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(status("Order")).toHaveTextContent("beta gamma fixed alpha delta");
      await expect.element(move("down", "Alpha")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(status("Order")).toHaveTextContent("beta gamma fixed delta alpha");
      // It cannot go further down, so its other button has the focus.
      await expect.element(move("down", "Alpha")).toBeDisabled();
      await expect.element(move("up", "Alpha")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(status("Order")).toHaveTextContent("beta gamma fixed alpha delta");
      await expect.element(move("up", "Alpha")).toHaveFocus();
    });

    // behavior: SortableList.movesWithButtons
    test("in a dialog too the focus stays with a row that goes to an end", async () => {
      await mount("sortable-list-dialog");
      await page.getByRole("button", { name: "Sort" }).click();
      await expect.element(page.getByRole("dialog", { name: "Put in order" })).toBeVisible();
      await expect.element(move("down", "Alpha")).toBeEnabled();
      (move("up", "Beta").element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(move("up", "Beta")).toBeDisabled();
      await expect.element(move("down", "Beta")).toHaveFocus();
      // The dialog takes back a focus that it finds lost.
      await wait(100);
      await expect.element(move("down", "Beta")).toHaveFocus();
    });
  });
}
