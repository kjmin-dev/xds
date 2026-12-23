import assert from "node:assert/strict";
import { test } from "node:test";
import {
  catchesUp,
  FEED_PAGE,
  type FeedFollow,
  type FeedVoice,
  feedChanged,
  feedFrom,
  feedHeld,
  feedResized,
  feedScrolled,
  feedSentToEnd,
  FOLLOWING,
  saysMessage,
  sentBack,
  wantsEarlier,
} from "./conversationFeed.ts";

const VIEWPORT = 400;

/** A scroll view as the feed sees it, and what Conversation does with its events. */
class Feed {
  follow: FeedFollow = FOLLOWING;
  offset = 0;
  content = 0;
  viewport = VIEWPORT;
  /** What the app says of the bottom, if it does. */
  word: boolean | undefined;
  following() {
    return this.word ?? this.follow.atBottom;
  }
  settle() {
    if (catchesUp(this.follow, this.following())) this.toEnd();
  }
  toEnd() {
    this.follow = feedSentToEnd(this.follow);
    this.scrollTo(this.content - this.viewport);
  }
  scrollTo(offset: number) {
    const before = this.follow;
    this.offset = offset;
    this.follow = feedScrolled(this.follow, {
      offset,
      content: this.content,
      viewport: this.viewport,
    });
    if (sentBack(before, this.follow)) this.toEnd();
  }
  /** New or growing content at the end. */
  grow(height: number) {
    this.content += height;
    this.follow = feedResized(this.follow, { content: this.content }, this.following());
    this.settle();
  }
  resize(viewport: number) {
    this.viewport = viewport;
    this.follow = feedResized(this.follow, { viewport }, this.following());
    this.settle();
  }
  hold(held: boolean) {
    this.follow = feedHeld(this.follow, held);
    if (!held) this.settle();
  }
  left() {
    return this.content - this.viewport - this.offset;
  }
}

function opened(content = 2000): Feed {
  const feed = new Feed();
  feed.resize(VIEWPORT);
  feed.grow(content);
  return feed;
}

// behavior: Conversation.sticksToBottom
test("a feed opens at its newest message and stays there as content comes in and grows", () => {
  const feed = opened();
  assert.equal(feed.left(), 0);
  for (const height of [120, 20, 20, 600]) {
    feed.grow(height);
    assert.equal(feed.left(), 0);
    assert.equal(feed.follow.atBottom, true);
  }
  // The keyboard takes room.
  feed.resize(150);
  assert.equal(feed.left(), 0);
  // Content that grew before the scroll view caught up is no scroll of the reader's.
  feed.content += 300;
  feed.scrollTo(feed.offset);
  assert.equal(feed.follow.atBottom, true);
});

// behavior: Conversation.releasesOnScrollUp
test("a short scroll up lets go at once, and what arrives then moves nothing", () => {
  const feed = opened();
  // More of a message comes in between two events of the same scroll.
  feed.content += 20;
  feed.scrollTo(feed.offset - 3);
  assert.equal(feed.follow.atBottom, false);
  const reading = feed.offset;
  for (const height of [20, 20, 500]) feed.grow(height);
  assert.equal(feed.offset, reading);
  assert.equal(feed.follow.atBottom, false);
});

test("a feed under a finger is not moved, and catches up when it lets go", () => {
  const feed = opened();
  feed.hold(true);
  feed.grow(60);
  assert.equal(feed.left(), 60);
  feed.hold(false);
  assert.equal(feed.left(), 0);
});

test("a scroll down follows again near the end, and one that only came near by growth does not", () => {
  const feed = opened();
  feed.scrollTo(1000);
  feed.scrollTo(1500);
  assert.equal(feed.follow.atBottom, false);
  feed.scrollTo(1580);
  assert.equal(feed.follow.atBottom, true);
  // Bouncing back from past the end is not a scroll up.
  feed.scrollTo(1640);
  feed.scrollTo(1600);
  assert.equal(feed.follow.atBottom, true);
  // A few points up is up, however near the end is.
  feed.scrollTo(1590);
  feed.scrollTo(1589);
  assert.equal(feed.follow.atBottom, false);
});

// behavior: Conversation.jumpsToLatest
test("the jump control's scroll to the end follows again, through content that arrives on the way", () => {
  const feed = opened();
  feed.scrollTo(200);
  feed.follow = feedSentToEnd(feed.follow, true);
  // An animated scroll passes places far from the end.
  feed.scrollTo(500);
  feed.scrollTo(900);
  assert.equal(feed.follow.atBottom, true);
  feed.grow(100);
  assert.equal(feed.left(), 0);
});

test("a jump over rows that are measured on the way still ends at the end", () => {
  const feed = opened(9000);
  feed.scrollTo(200);
  feed.follow = feedSentToEnd(feed.follow, true);
  feed.scrollTo(4000);
  // The rows above turned out lower than the list took them to be.
  feed.content -= 300;
  feed.scrollTo(3700);
  assert.equal(feed.follow.atBottom, true);
  assert.equal(feed.left(), 0);
  // The jump is over: a scroll up lets go again.
  feed.scrollTo(feed.offset - 5);
  assert.equal(feed.follow.atBottom, false);
});

test("rows measured as the feed catches up move it back without letting go of it", () => {
  // What a list did in the iOS Simulator at the end of a jump: a page of rows at the end came
  // in, and the place of those above moved by what their estimate was off.
  const feed = opened(6149);
  feed.content = 7038;
  feed.follow = feedSentToEnd(feedResized(feed.follow, { content: 7038 }, true));
  feed.scrollTo(feed.offset - 34);
  assert.equal(feed.follow.atBottom, true);
  assert.equal(feed.left(), 0);
  // And one that got lower, which left the scroll view past its end for a moment.
  feed.grow(-29);
  feed.scrollTo(feed.offset - 57);
  assert.equal(feed.follow.atBottom, true);
  assert.equal(feed.left(), 0);
});

test("a finger ends a jump where it is", () => {
  const feed = opened(9000);
  feed.scrollTo(200);
  feed.follow = feedSentToEnd(feed.follow, true);
  feed.scrollTo(4000);
  feed.hold(true);
  feed.scrollTo(3990);
  feed.hold(false);
  assert.equal(feed.offset, 3990);
  assert.equal(feed.follow.atBottom, false);
});

test("the app's word decides whether the feed follows, and the scroll is still told", () => {
  const feed = new Feed();
  feed.word = false;
  feed.resize(VIEWPORT);
  feed.grow(2000);
  assert.equal(feed.offset, 0);
  assert.equal(feed.follow.atBottom, false);
  feed.word = true;
  feed.grow(100);
  assert.equal(feed.left(), 0);
  assert.equal(feed.follow.atBottom, true);
});

/** The keys of a feed whose first message is `m<from>`. */
const keys = (from: number) => (index: number) => `m${from + index}`;

// behavior: Conversation.windowsLongFeed
test("a long feed gives its list the last page, and an earlier one as the reader nears the top", () => {
  const keyOf = keys(0);
  let range = feedFrom(1000 - FEED_PAGE, 1000, keyOf);
  assert.deepEqual(range, { start: 980, count: 1000, first: "m980" });
  const far: FeedFollow = {
    ...FOLLOWING,
    atBottom: false,
    content: 3000,
    viewport: 400,
    offset: 900,
  };
  assert.equal(wantsEarlier(range, far), false);
  assert.equal(wantsEarlier(range, { ...far, offset: 300 }), true);
  range = feedFrom(range.start - FEED_PAGE, 1000, keyOf);
  assert.equal(range.start, 960);
  // Nothing is above the first message.
  assert.equal(wantsEarlier(feedFrom(0, 1000, keyOf), { ...far, offset: 0 }), false);
});

test("a page too short to scroll takes the one before it, and a feed at its end does not", () => {
  const range = feedFrom(980, 1000, keys(0));
  assert.equal(wantsEarlier(range, { ...FOLLOWING, content: 600, viewport: 400 }), true);
  // It opened on its end, whose scroll has not been told yet.
  assert.equal(wantsEarlier(range, { ...FOLLOWING, content: 2000, viewport: 400 }), false);
  assert.equal(wantsEarlier(range, FOLLOWING), false);
});

test("the list keeps its messages as others are added after them and put before them", () => {
  const range = feedFrom(80, 100, keys(100));
  assert.equal(range.first, "m180");
  assert.equal(feedChanged(range, 100, keys(100)), range);
  assert.deepEqual(feedChanged(range, 103, keys(100)), { ...range, count: 103 });
  assert.deepEqual(feedChanged(range, 150, keys(50)), { start: 130, count: 150, first: "m180" });
  // Some before and some after, at once.
  assert.deepEqual(feedChanged(range, 160, keys(50)), { start: 130, count: 160, first: "m180" });
  // Another conversation in its place.
  assert.deepEqual(feedChanged(range, 50, keys(900)), { start: 30, count: 50, first: "m930" });
  // An empty feed that gets its messages.
  assert.equal(feedChanged(feedFrom(0, 0, keys(0)), 50, keys(0)).start, 30);
});

test("a screen reader hears each new message once, when it is complete, and not the feed", () => {
  const voice: FeedVoice = { opened: false, said: undefined };
  assert.equal(saysMessage(voice, "a", false), false);
  voice.opened = true;
  assert.equal(saysMessage(voice, "a", false), false);
  assert.equal(saysMessage(voice, "b", true), false);
  assert.equal(saysMessage(voice, "b", true), false);
  assert.equal(saysMessage(voice, "b", false), true);
  // Drawn again by the list, or edited.
  assert.equal(saysMessage(voice, "b", false), false);
  assert.equal(saysMessage(voice, "c", false), true);
});

test("a message that was streaming as the feed opened is said when it ends", () => {
  const voice: FeedVoice = { opened: false, said: undefined };
  assert.equal(saysMessage(voice, "a", true), false);
  voice.opened = true;
  assert.equal(saysMessage(voice, "a", false), true);
});
