import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeFileUpload(mount: Mount) {
  describe("FileUpload", () => {
    test("lists chosen files with sizes, removes files via labelled buttons, and announces errors", async () => {
      await mount("file-upload");
      await expect.element(page.getByText("report.pdf")).toBeVisible();
      await expect.element(page.getByText("240 KB")).toBeVisible();
      await expect.element(page.getByText("chart.png")).toBeVisible();

      await page.getByRole("button", { name: "Remove report.pdf" }).click();
      await expect
        .element(page.getByRole("status", { name: "Uploaded names" }))
        .toHaveTextContent("chart.png");
      await expect.element(page.getByText("report.pdf")).not.toBeInTheDocument();

      await page.getByRole("button", { name: "Remove chart.png" }).click();
      await expect.element(page.getByText("Attach at least one document.")).toBeVisible();
    });

    test("accepts files through the hidden file input, keeps FormData in sync, re-accepts removed files, disables locked uploads, and resets uncontrolled files", async () => {
      await mount("file-upload");
      const group = page.getByRole("group", { name: "Documents" });
      await expect.element(group).toBeVisible();
      const form = group.element().closest("form") as HTMLFormElement;
      const input = group.element().querySelector<HTMLInputElement>('input[type="file"]');
      if (!input) throw new Error("expected hidden file input");
      const pick = (file: File) => {
        const dt = new DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      };
      const submittedNames = () =>
        new FormData(form)
          .getAll("documents")
          .filter((entry): entry is File => entry instanceof File && entry.name !== "")
          .map((file) => file.name);

      pick(new File(["hello"], "summary.pdf", { type: "application/pdf" }));
      await expect
        .element(page.getByRole("status", { name: "Uploaded names" }))
        .toHaveTextContent("report.pdf,chart.png,summary.pdf");
      await expect.poll(submittedNames).toEqual(["summary.pdf"]);

      // Removing a file drops it from FormData and lets the same file be chosen again.
      await page.getByRole("button", { name: "Remove summary.pdf" }).click();
      await expect
        .element(page.getByRole("status", { name: "Uploaded names" }))
        .toHaveTextContent("report.pdf,chart.png");
      await expect.poll(submittedNames).toEqual([]);
      pick(new File(["hello"], "summary.pdf", { type: "application/pdf" }));
      await expect
        .element(page.getByRole("status", { name: "Uploaded names" }))
        .toHaveTextContent("report.pdf,chart.png,summary.pdf");
      await expect.poll(submittedNames).toEqual(["summary.pdf"]);

      // A picker closed without a choice empties the input, and the form still sends the file.
      input.files = new DataTransfer().files;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await expect.poll(submittedNames).toEqual(["summary.pdf"]);
      await expect
        .element(page.getByRole("status", { name: "Uploaded names" }))
        .toHaveTextContent("report.pdf,chart.png,summary.pdf");

      // Uncontrolled upload removes a file and restores it on form reset.
      await page.getByRole("button", { name: "Remove notes.txt" }).click();
      await expect.element(page.getByText("notes.txt")).not.toBeInTheDocument();
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(page.getByText("notes.txt")).toBeVisible();
      // Controlled upload keeps its files and hidden input after form reset.
      await expect.element(page.getByText("summary.pdf")).toBeVisible();
      await expect.poll(submittedNames).toEqual(["summary.pdf"]);

      // Disabled upload disables both its browse and remove buttons.
      await expect.element(page.getByRole("button", { name: "Remove frozen.pdf" })).toBeDisabled();
    });
  });
}
