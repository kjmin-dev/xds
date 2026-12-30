import { el, ui } from "../kit.ts";

export const codeBlock = () => [
  el(
    "div",
    { class: "flex flex-col gap-3 max-w-lg" },
    ui.CodeBlock({
      title: "Install",
      language: "sh",
      code: "pnpm add @xds/react\nnpx xds doctor",
      showLineNumbers: true,
    }),
    ui.CodeBlock({
      title: "total.ts",
      language: "ts",
      code: '// What the cart comes to.\nfunction total(prices: number[]) {\n  if (prices.length === 0) return "0.00";\n  return sum(prices).toFixed(2);\n}',
    }),
  ),
];
