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
