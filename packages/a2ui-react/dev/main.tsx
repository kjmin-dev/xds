import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Preview } from "../src/preview.tsx";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");

// `?case=<name>` draws one case, which is what the A2UI consumer check takes a picture of.
const name = new URLSearchParams(location.search).get("case") ?? undefined;

createRoot(root).render(
  <StrictMode>
    <main>
      <Preview name={name} />
    </main>
  </StrictMode>,
);
