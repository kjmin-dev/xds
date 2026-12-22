import { el, keep, ui } from "../kit.ts";

const ANSWER = "I inspected the change and ran the token validator.";

export const message = () => [
  el(
    "div",
    { class: "flex max-w-2xl flex-col gap-3" },
    ui.Message({
      role: "user",
      author: "You",
      timestamp: "10:12",
      content: "Summarize the diff and check whether tests pass.",
    }),
    ui.Message({
      role: "assistant",
      author: "Acme Agent",
      timestamp: "10:12",
      content: ANSWER,
      branchIndex: (state) => state.answerBranch,
      branchCount: 2,
      feedback: (state) => state.answerFeedback,
      onBranchChange: (_, answerBranch) => ({ answerBranch }),
      onCopy: keep,
      onRegenerate: keep,
      onFeedback: (_, answerFeedback) => ({ answerFeedback }),
    }),
    // Without an author, a message is from what the labels call its role.
    ui.Message({ role: "assistant", content: ANSWER, streaming: (state) => state.answering }),
    ui.Message({ role: "system", content: "The agent works in a copy of the repository." }),
    el(
      "div",
      {},
      ui.Button(
        { size: "sm", onPress: ({ answering }) => ({ answering: !answering }) },
        ({ answering }) => (answering ? "Finish the answer" : "Stream an answer"),
      ),
    ),
  ),
];
