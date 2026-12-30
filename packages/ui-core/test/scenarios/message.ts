import type { MessageFeedback } from "../../src/message.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

/** A message with every action, one in Korean without an author, and one still arriving. */
export function message(): Screen {
  const { ui, el, screen } = builder<{
    branch: number;
    feedback: MessageFeedback | undefined;
    streaming: boolean;
  }>();
  return screen({ branch: 0, feedback: undefined, streaming: true }, [
    ui.Message({
      role: "assistant",
      author: "Agent",
      content: "Hello world",
      branchIndex: ({ branch }) => branch,
      branchCount: 2,
      feedback: ({ feedback }) => feedback,
      onBranchChange: (_, branch) => ({ branch }),
      onFeedback: (_, feedback) => ({ feedback }),
    }),
    ui.Labels({ locale: "ko" }, ui.Message({ role: "assistant", content: "안녕하세요" })),
    el(
      "div",
      { id: "arriving" },
      ui.Message({
        role: "assistant",
        content: "Word by",
        streaming: ({ streaming }) => streaming,
      }),
    ),
    ui.Button({ onPress: () => ({ streaming: false }) }, "Finish"),
  ]);
}

export const MARKDOWN = `## What failed

Two checks **failed** in [the *web* suite](https://xds.dev/runs/1):

1. \`build\`, on ~~Tuesday~~ today
2. \`test\`
   - in Safari

> Try it again.

\`\`\`sh
pnpm test
\`\`\`

| Check | Time |
| --- | --: |
| build | 12 |

---

<img src=x> ![A chart](https://xds.dev/chart.png) [no](javascript:alert(1))`;

/** A message in Markdown whose links the app opens, and one that is still arriving. */
export function messageMarkdown(): Screen {
  const { ui, el, screen } = builder<{ opened: string; parts: number }>();
  const parts = [
    "# Plan\n\n- Read the **first",
    "** file",
    "\n- Then the second",
    "\n\n```ts\nconst",
  ];
  return screen({ opened: "", parts: 1 }, [
    ui.Message({
      id: "whole",
      role: "assistant",
      content: MARKDOWN,
      markdown: true,
      onLinkPress: (_, opened) => ({ opened }),
    }),
    ui.Message({
      id: "arriving",
      role: "assistant",
      content: (state) => parts.slice(0, state.parts).join(""),
      markdown: true,
      streaming: true,
    }),
    ui.Message({ id: "plain", role: "user", content: "**as** written" }),
    ui.Button({ onPress: (state) => ({ parts: state.parts + 1 }) }, "More"),
    el("p", {}, "Opened: ", (state) => state.opened),
  ]);
}
