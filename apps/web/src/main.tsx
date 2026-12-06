import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./styles/app.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");

const isDesign = location.pathname === "/design";
document.title = isDesign ? "Acme design system — Acme" : "Acme";

// `/design` is the design preview: every token and component on one page. Everything else is
// the app. Each is loaded on demand, so the preview adds nothing to the app's bundle.
const Screen = lazy(async () =>
  isDesign
    ? { default: (await import("./DesignPreview.tsx")).DesignPreview }
    : { default: (await import("./App.tsx")).App },
);

createRoot(root).render(
  <StrictMode>
    <Suspense>
      <Screen />
    </Suspense>
  </StrictMode>,
);
