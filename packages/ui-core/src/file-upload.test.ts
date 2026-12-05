import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fileRemoveLabel,
  formatFileSize,
  matchesAccept,
  mergeUploadedFiles,
  parseAccept,
  removeUploadedFile,
} from "./file-upload.ts";

test("formatFileSize formats bytes, kilobytes, megabytes, and gigabytes", () => {
  assert.equal(formatFileSize(0), "0 B");
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(1536), "1.5 KB");
  assert.equal(formatFileSize(245_760), "240 KB");
  assert.equal(formatFileSize(2_621_440), "2.5 MB");
});

test("matchesAccept supports MIME types, wildcards, and extensions", () => {
  assert.deepEqual(parseAccept("image/*, .pdf "), ["image/*", ".pdf"]);
  assert.equal(matchesAccept({ name: "photo.png", type: "image/png" }, "image/*,.pdf"), true);
  assert.equal(matchesAccept({ name: "report.PDF", type: "" }, "image/*,.pdf"), true);
  assert.equal(matchesAccept({ name: "notes.txt", type: "text/plain" }, "image/*,.pdf"), false);
  assert.equal(matchesAccept({ name: "any.bin" }, undefined), true);
});

test("mergeUploadedFiles enforces single/multiple, maxFiles, maxFileSize, and accept", () => {
  const a = { name: "a.pdf", size: 100, type: "application/pdf" };
  const b = { name: "b.pdf", size: 200, type: "application/pdf" };
  const huge = { name: "huge.pdf", size: 5000, type: "application/pdf" };
  const wrong = { name: "notes.txt", size: 50, type: "text/plain" };

  assert.deepEqual(mergeUploadedFiles([a], [b], { multiple: false }), [b]);
  assert.deepEqual(
    mergeUploadedFiles([a], [b, huge, wrong], {
      multiple: true,
      maxFiles: 2,
      maxFileSize: 1000,
      accept: ".pdf",
    }),
    [a, b],
  );
  assert.deepEqual(removeUploadedFile([a, b], 0), [b]);
  assert.equal(fileRemoveLabel({ removeItem: "Remove {name}" }, "a.pdf"), "Remove a.pdf");
});
