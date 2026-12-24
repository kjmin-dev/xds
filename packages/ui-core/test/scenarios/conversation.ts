import { builder, type Screen } from "../../src/preview/model.ts";

/** Room for a feed of one height, as an app's page gives it. */
const FRAME = { display: "flex", "flex-direction": "column", height: "240px" };

const LINE = "The index is built concurrently, so writes go on while it is. ";

/** A short feed, whose messages are all drawn, and the ways it grows. */
export function conversation(): Screen {
  const { ui, el, show, screen } = builder<{
    lines: number;
    added: boolean;
    told: string;
    jumps: number;
  }>();
  return screen({ lines: 1, added: false, told: "", jumps: 0 }, [
    el(
      "div",
      { style: FRAME },
      ui.Conversation(
        {
          label: "Chat log",
          onJumpToLatest: ({ jumps }) => ({ jumps: jumps + 1 }),
          onAtBottomChange: ({ told }, atBottom) => ({ told: `${told} ${atBottom}` }),
        },
        ...Array.from({ length: 8 }, (_, index) =>
          ui.Message({ role: "user", author: "You", content: `Question ${index + 1}. ${LINE}` }),
        ),
        ui.Message({
          role: "assistant",
          author: "Agent",
          content: ({ lines }) => `Answer. ${LINE.repeat(lines)}`,
        }),
        show(
          ({ added }) => added,
          ui.Message({ role: "user", author: "You", content: "One more question." }),
        ),
      ),
    ),
    ui.Button({ onPress: ({ lines }) => ({ lines: lines + 4 }) }, "Say more"),
    ui.Button({ onPress: () => ({ added: true }) }, "Ask more"),
    el("output", { "aria-label": "Told" }, ({ told }) => told),
    el("output", { "aria-label": "Jumps" }, ({ jumps }) => jumps),
    ui.Conversation({ label: "New chat", empty: "Ask a question to begin." }),
  ]);
}

/** A feed whose list of messages is empty at first: two that are not there, and white space. */
export function conversationEmpty(): Screen {
  const { ui, show, screen } = builder<{ asked: boolean }>();
  const message = (content: string) =>
    show(({ asked }) => asked, ui.Message({ role: "user", author: "You", content }));
  return screen({ asked: false }, [
    ui.Conversation(
      { label: "Empty list", empty: "Nothing here yet." },
      message("First"),
      " ",
      message("Second"),
    ),
    ui.Conversation({
      label: "Empty long feed",
      empty: "Nothing here yet.",
      count: ({ asked }) => (asked ? 1 : 0),
      renderItem: () => ui.Message({ role: "user", author: "You", content: "Only" }),
    }),
    ui.Button({ onPress: ({ asked }) => ({ asked: !asked }) }, "Ask or clear"),
  ]);
}

/** A long feed: a thousand messages of one sentence to five, and more before and after them. */
export function conversationLong(): Screen {
  const { ui, el, screen } = builder<{ earlier: number; later: number; lines: number }>();
  const COUNT = 1000;
  return screen({ earlier: 0, later: 0, lines: 1 }, [
    el(
      "div",
      { style: FRAME },
      ui.Conversation({
        label: "Long chat",
        count: ({ earlier, later }) => COUNT + earlier + later,
        itemKey: ({ earlier }, index) => `message ${index - earlier}`,
        renderItem: ({ earlier, later, lines }, index) => {
          const number = index - earlier;
          const last = number === COUNT + later - 1;
          return ui.Message(
            {
              role: "assistant",
              author: `No. ${number}`,
              content: LINE.repeat(last ? lines : 1 + (Math.abs(number) % 5)),
            },
            ui.Button({ "aria-label": `Open ${number}` }, "Open"),
          );
        },
      }),
    ),
    ui.Button({ onPress: ({ lines }) => ({ lines: lines + 4 }) }, "Say more"),
    ui.Button({ onPress: ({ later }) => ({ later: later + 1 }) }, "Ask more"),
    ui.Button({ onPress: ({ earlier }) => ({ earlier: earlier + 30 }) }, "Load earlier"),
  ]);
}

/** A feed whose end the app follows or not, whatever its scroll says. */
export function conversationControlled(): Screen {
  const { ui, el, screen } = builder<{ follows: boolean; lines: number; told: string }>();
  return screen({ follows: false, lines: 1, told: "" }, [
    el(
      "div",
      { style: FRAME },
      ui.Conversation(
        {
          label: "Kept chat",
          atBottom: ({ follows }) => follows,
          onAtBottomChange: ({ told }, atBottom) => ({ told: `${told} ${atBottom}` }),
        },
        ...Array.from({ length: 8 }, (_, index) =>
          ui.Message({ role: "user", author: "You", content: `Question ${index + 1}. ${LINE}` }),
        ),
        ui.Message({
          role: "assistant",
          author: "Agent",
          content: ({ lines }) => LINE.repeat(lines),
        }),
      ),
    ),
    ui.Button({ onPress: ({ follows }) => ({ follows: !follows }) }, "Follow"),
    ui.Button({ onPress: ({ lines }) => ({ lines: lines + 4 }) }, "Say more"),
    el("output", { "aria-label": "Told" }, ({ told }) => told),
  ]);
}
