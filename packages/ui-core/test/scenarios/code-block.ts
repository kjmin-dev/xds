import { builder } from "../../src/preview/model.ts";

type State = { language: string };
const { ui, screen } = builder<State>();

const CODE = 'const total = 3; // sum\n\nreturn "done";';

/** The same code with its lines numbered and without, in a language that a button changes. */
export function codeBlock() {
  return screen({ language: "ts" }, [
    ui.CodeBlock({ id: "plain", title: "Plain", code: CODE, language: (s) => s.language }),
    ui.CodeBlock({
      id: "numbered",
      title: "Numbered",
      code: CODE,
      language: (s) => s.language,
      showLineNumbers: true,
    }),
    ui.Button({ onPress: () => ({ language: "text" }) }, "As text"),
  ]);
}
