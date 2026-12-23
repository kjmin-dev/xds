import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createConversationFeed,
  feedLayoutStyle,
  type FeedView,
  layOutFeed,
  scrolledAtBottom,
} from "./conversation-feed.ts";

const COUNT = 1000;
/** Messages of different heights, as measured: 40 to 220 pixels. */
const height = (index: number) => 40 + (index % 10) * 20;
const key = (index: number) => `m${index}`;
const measured = new Map(Array.from({ length: COUNT }, (_, i) => [key(i), height(i)]));

const view = (own: Partial<FeedView> = {}): FeedView => ({
  ...createConversationFeed().view(),
  viewport: 400,
  gap: 12,
  heights: measured,
  ...own,
});

test("a feed opens at its end, drawing the last messages alone", () => {
  const layout = layOutFeed(view(), COUNT, key, undefined);
  assert.equal(layout.end, COUNT);
  assert.equal(layout.after, 0);
  assert.ok(COUNT - layout.start < 20, `drew ${COUNT - layout.start}`);
  // The room before the first message drawn is that of all the messages before it, with gaps.
  let before = 0;
  for (let index = 0; index < layout.start; index += 1) before += height(index) + 12;
  assert.equal(layout.before, before);
});

test("the rows drawn and the room around them are together as tall as the whole feed", () => {
  const place = { key: key(500), index: 500, into: 10 };
  const { start, end, before, after } = layOutFeed(
    view({ atBottom: false, place }),
    COUNT,
    key,
    undefined,
  );
  assert.ok(start < 500 && end > 500 && end - start < 25);
  let drawn = 0;
  for (let index = start; index < end; index += 1) drawn += height(index);
  drawn += (end - start - 1) * 12;
  let all = (COUNT - 1) * 12;
  for (let index = 0; index < COUNT; index += 1) all += height(index);
  assert.equal(before + drawn + after, all);
  assert.deepEqual(feedLayoutStyle({ before: 7, after: 9 } as never), {
    "--acme-feed-before": "7px",
    "--acme-feed-after": "9px",
  });
});

test("messages put before the reader's do not change which ones are drawn", () => {
  const place = { key: key(500), index: 500, into: 10 };
  const reading = view({ atBottom: false, place });
  const before = layOutFeed(reading, COUNT, key, undefined);
  // Fifty earlier messages: each of the others is fifty places further on.
  const after = layOutFeed(reading, COUNT + 50, (index) => key(index - 50), undefined);
  // Those new ones are not measured, and lie outside what is drawn.
  assert.equal(after.keys[after.start], before.keys[before.start]);
  assert.equal(after.keys[after.end - 1], before.keys[before.end - 1]);
});

test("the app's word for whether the feed is at its end wins over the scroll's", () => {
  const top = layOutFeed(view(), COUNT, key, false);
  assert.equal(top.start, 0);
  const place = { key: key(5), index: 5, into: 0 };
  const end = layOutFeed(view({ atBottom: false, place }), COUNT, key, true);
  assert.equal(end.end, COUNT);
});

test("a feed without messages, and one without keys, are laid out", () => {
  assert.equal(layOutFeed(view(), 0, key, undefined).end, 0);
  const layout = layOutFeed(view({ heights: new Map() }), 3, undefined, undefined);
  assert.deepEqual([...layout.keys], ["0", "1", "2"]);
  assert.deepEqual([layout.start, layout.end], [0, 3]);
});

test("a scroll up lets go of the end at once, and content that grew does not", () => {
  const scroll = { offset: 600, content: 1000, viewport: 400 };
  assert.equal(scrolledAtBottom(true, 600, scroll), true);
  // Ten lines came in, and the scroll has not moved: the feed catches up.
  assert.equal(scrolledAtBottom(true, 600, { ...scroll, content: 1200 }), true);
  assert.equal(scrolledAtBottom(true, 600, { ...scroll, offset: 597 }), false);
  assert.equal(scrolledAtBottom(true, 600, { ...scroll, offset: 597, content: 1200 }), false);
});

test("a scroll down near the end follows it again", () => {
  const scroll = { offset: 580, content: 1000, viewport: 400 };
  assert.equal(scrolledAtBottom(false, 500, scroll), true);
  assert.equal(scrolledAtBottom(false, 500, { ...scroll, offset: 560 }), false);
  // Up, and still near: the reader is leaving.
  assert.equal(scrolledAtBottom(false, 590, scroll), false);
});
