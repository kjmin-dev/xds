import { mount } from "svelte";
import "./styles/app.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");

const isDesign = location.pathname === "/design";
document.title = isDesign ? "Acme design system — Acme" : "Acme";

// `/design` is the design preview: every token and component on one page. Everything else is
// the app. Each is loaded on demand, so the preview adds nothing to the app's bundle.
const { default: Screen } = isDesign
  ? await import("./DesignPreview.svelte")
  : await import("./App.svelte");

mount(Screen, { target: root });
