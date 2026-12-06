import { render } from "@solidjs/web";
import { Loading, lazy } from "solid-js";
import "./styles/app.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");

const isDesign = location.pathname === "/design";
document.title = isDesign ? "Acme design system — Acme" : "Acme";

// `/design` is the design preview: every token and component on one page. Everything else is
// the app. Each is loaded on demand, so the preview adds nothing to the app's bundle.
const Screen = lazy(() =>
  isDesign
    ? import("./DesignPreview.tsx").then((module) => ({ default: module.DesignPreview }))
    : import("./App.tsx").then((module) => ({ default: module.App })),
);

render(
  () => (
    <Loading>
      <Screen />
    </Loading>
  ),
  root,
);
