import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyUploadedFiles,
  documentPickerType,
  fileRemoveLabel,
  formatFileSize,
  inferMimeType,
  matchesAccept,
  mergeUploadedFiles,
  parseAccept,
  removeUploadedFile,
  type UploadFile,
} from "./fileUploadHelpers.ts";

test("formatFileSize formats bytes, kilobytes, megabytes, and gigabytes cleanly", () => {
  assert.equal(formatFileSize(0), "0 B");
  assert.equal(formatFileSize(-12), "0 B");
  assert.equal(formatFileSize(Number.NaN), "0 B");
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(1024), "1 KB");
  assert.equal(formatFileSize(1536), "1.5 KB");
  assert.equal(formatFileSize(240 * 1024), "240 KB");
  assert.equal(formatFileSize(1.5 * 1024 * 1024), "1.5 MB");
  assert.equal(formatFileSize(25 * 1024 * 1024), "25 MB");
  assert.equal(formatFileSize(2 * 1024 * 1024 * 1024), "2 GB");
});

test("parseAccept splits and trims non-empty tokens", () => {
  assert.equal(parseAccept(undefined), undefined);
  assert.equal(parseAccept(" , "), undefined);
  assert.deepEqual(parseAccept("image/*, .pdf , application/json"), [
    "image/*",
    ".pdf",
    "application/json",
  ]);
});

test("documentPickerType maps common extensions to MIME types and falls back to */* on unknown extensions", () => {
  assert.equal(documentPickerType(undefined), "*/*");
  assert.equal(documentPickerType(" , "), "*/*");
  assert.equal(documentPickerType("*/*"), "*/*");
  assert.equal(documentPickerType("image/*, */*"), "*/*");

  assert.deepEqual(documentPickerType("image/*, application/pdf"), ["image/*", "application/pdf"]);
  assert.deepEqual(
    documentPickerType(
      ".pdf, .png, .jpg, .jpeg, .gif, .webp, .svg, .txt, .csv, .json, .zip, .doc, .docx",
    ),
    [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/gif",
      "image/webp",
      "image/svg+xml",
      "text/plain",
      "text/csv",
      "application/json",
      "application/zip",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
  );
  // Case-insensitive and deduplicates overlapping extension + MIME tokens.
  assert.deepEqual(documentPickerType("IMAGE/*, .PDF, application/pdf"), [
    "image/*",
    "application/pdf",
  ]);
  // Unknown extensions or invalid tokens fall back to "*/*" so valid files remain pickable.
  assert.equal(documentPickerType(".heic"), "*/*");
  assert.equal(documentPickerType("image/*, .pdf, .heic"), "*/*");
  assert.equal(documentPickerType("not-a-mime"), "*/*");
});

test("inferMimeType derives MIME types from common filename extensions", () => {
  assert.equal(inferMimeType("photo.png"), "image/png");
  assert.equal(inferMimeType("ARCHIVE.ZIP"), "application/zip");
  assert.equal(
    inferMimeType("report.docx"),
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  );
  assert.equal(inferMimeType("README"), undefined);
  assert.equal(inferMimeType(".env"), undefined);
  assert.equal(inferMimeType("scan.heic"), undefined);
});

test("matchesAccept checks extensions, wildcards, exact MIME types, and inferred MIME types when type is omitted", () => {
  const pdf: UploadFile = { name: "Report.PDF", type: "application/pdf" };
  const png: UploadFile = { name: "photo.png", type: "image/png" };
  const txt: UploadFile = { name: "notes.txt", type: "text/plain" };
  const untypedPng: UploadFile = { name: "photo.png" };
  const untypedPdf: UploadFile = { name: "Contract.PDF" };
  const untypedTxt: UploadFile = { name: "notes.txt" };
  const unknownExt: UploadFile = { name: "model.stl" };

  assert.equal(matchesAccept(pdf, undefined), true);
  assert.equal(matchesAccept(pdf, "*/*"), true);
  assert.equal(matchesAccept(pdf, ".pdf"), true);
  assert.equal(matchesAccept(pdf, "application/pdf"), true);
  assert.equal(matchesAccept(png, "image/*,.pdf"), true);
  assert.equal(matchesAccept(txt, "image/*,.pdf"), false);

  // Infers MIME from extension when file.type is absent.
  assert.equal(matchesAccept(untypedPng, "image/*"), true);
  assert.equal(matchesAccept(untypedPng, "image/png"), true);
  assert.equal(matchesAccept(untypedPdf, "application/pdf"), true);
  assert.equal(matchesAccept(untypedTxt, "image/*"), false);
  // Unknown extensions still work with explicit extension accept tokens post-pick.
  assert.equal(matchesAccept(unknownExt, ".stl"), true);
  assert.equal(matchesAccept(unknownExt, "image/*"), false);
});

test("mergeUploadedFiles enforces accept, maxFileSize, multiple, maxFiles, and deduplication", () => {
  const a: UploadFile = { name: "a.pdf", size: 500, type: "application/pdf" };
  const b: UploadFile = { name: "b.png", size: 2000, type: "image/png" };
  const huge: UploadFile = { name: "huge.pdf", size: 10_000, type: "application/pdf" };
  const c: UploadFile = { name: "c.pdf", size: 700, type: "application/pdf" };

  // Single mode replaces with the first valid file.
  assert.deepEqual(mergeUploadedFiles([a], [huge, b], { multiple: false, maxFileSize: 5000 }), [b]);
  // If all incoming files fail validation, existing files stay unchanged.
  assert.deepEqual(mergeUploadedFiles([a], [huge], { multiple: false, maxFileSize: 5000 }), [a]);

  // Multiple mode merges unique valid files up to maxFiles.
  assert.deepEqual(
    mergeUploadedFiles([a], [a, b, huge, c], {
      multiple: true,
      accept: ".pdf",
      maxFileSize: 5000,
      maxFiles: 2,
    }),
    [a, c],
  );
  assert.deepEqual(
    mergeUploadedFiles([a], [b, c], {
      multiple: true,
      maxFiles: 2,
    }),
    [a, b],
  );
});

test("applyUploadedFiles returns undefined when picking produces no list change", () => {
  const a: UploadFile = { name: "a.pdf", size: 500, type: "application/pdf", uri: "file:///a.pdf" };
  const b: UploadFile = { name: "b.png", size: 2000, type: "image/png", uri: "file:///b.png" };
  const c: UploadFile = { name: "c.pdf", size: 700, type: "application/pdf", uri: "file:///c.pdf" };
  const huge: UploadFile = { name: "huge.pdf", size: 10_000, type: "application/pdf" };

  // 0 new files accepted (rejected by accept or maxFileSize).
  assert.equal(applyUploadedFiles([a], [b], { accept: ".pdf" }), undefined);
  assert.equal(applyUploadedFiles([a], [huge], { maxFileSize: 5000 }), undefined);
  assert.equal(applyUploadedFiles([], [b], { multiple: true, accept: ".pdf" }), undefined);

  // Duplicates in multiple mode yield no change.
  assert.equal(applyUploadedFiles([a], [a], { multiple: true }), undefined);
  assert.equal(
    applyUploadedFiles([a], [{ name: "a.pdf", size: 500, uri: "file:///other/a.pdf" }], {
      multiple: true,
    }),
    undefined,
  );

  // Already at maxFiles yields no change.
  assert.equal(applyUploadedFiles([a, b], [c], { multiple: true, maxFiles: 2 }), undefined);

  // Identical single-file pick yields no change, while replacing with a different file emits.
  assert.equal(applyUploadedFiles([a], [{ ...a }], { multiple: false }), undefined);
  assert.deepEqual(applyUploadedFiles([a], [b], { multiple: false }), [b]);
  assert.deepEqual(applyUploadedFiles([a], [b], { multiple: true, maxFiles: 2 }), [a, b]);
});

test("removeUploadedFile drops only the item at the given index", () => {
  const files: UploadFile[] = [{ name: "one.txt" }, { name: "two.txt" }, { name: "three.txt" }];
  assert.deepEqual(
    removeUploadedFile(files, 1).map((file) => file.name),
    ["one.txt", "three.txt"],
  );
});

test("fileRemoveLabel substitutes the file name into labels or an override", () => {
  assert.equal(fileRemoveLabel({ removeItem: "Remove {name}" }, "budget.pdf"), "Remove budget.pdf");
  assert.equal(
    fileRemoveLabel({ removeItem: "Remove {name}" }, "budget.pdf", "Delete {name}"),
    "Delete budget.pdf",
  );
});
