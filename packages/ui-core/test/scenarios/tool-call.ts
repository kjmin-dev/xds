import { builder, type Screen } from "../../src/preview/model.ts";

export function toolCall(): Screen {
  const { ui, screen } = builder<Record<string, never>>();
  const call = { name: "search_docs", input: '{"q":"tokens"}', output: "12 pages" } as const;
  return screen({}, [
    ui.ToolCall({ ...call, status: "success" }),
    ui.Labels({ locale: "ko" }, ui.ToolCall({ ...call, name: "read_page", status: "running" })),
  ]);
}
