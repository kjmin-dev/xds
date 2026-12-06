import { createApp, defineAsyncComponent } from "vue";
import "./styles/app.css";

const isDesign = location.pathname === "/design";
document.title = isDesign ? "Acme design system — Acme" : "Acme";

// `/design` is the design preview: every token and component on one page. Everything else is
// the app. Each is loaded on demand, so the preview adds nothing to the app's bundle.
const Screen = defineAsyncComponent(() =>
  isDesign ? import("./DesignPreview.vue") : import("./App.vue"),
);

createApp(Screen).mount("#root");
