// The cases drawn as an app draws an agent's surfaces: each case's stream replayed through A2UI's
// MessageProcessor with the basic catalog and the xds catalogs, and its surfaces drawn with
// A2uiSurface. The development page, the documentation site and the A2UI consumer check draw
// them with this, and the browser tests replay them with `replay`.

import type { ReactCatalogComponent } from "@a2ui/react";
import { type ActionListener, MessageProcessor } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { useState } from "react";
import { type Case, CASES } from "./cases.ts";
import { xdsBasicCatalog, xdsCatalog, xdsPointerCatalog } from "./index.ts";
import { type Processor, Surfaces } from "./surfaces.tsx";

export { type Case, CASES, type Expected, type Step, type Target } from "./cases.ts";
export { type Processor, Surfaces } from "./surfaces.tsx";

/**
 * A processor that has taken every message of the case, with the catalogs an app on the web
 * registers: the basic catalog for layout and functions, and both xds catalogs. A case of an
 * agent that knows only the basic catalog has it drawn with xds.
 */
export function replay(entry: Case, onAction?: ActionListener): Processor {
  // The basic catalog's components are web components, which A2uiSurface draws beside React ones.
  const processor = new MessageProcessor<ReactCatalogComponent>(
    [entry.xdsBasic ? xdsBasicCatalog : basicCatalog, xdsCatalog, xdsPointerCatalog],
    onAction,
  );
  // The cases are written as plain objects; the processor checks every message against the
  // specification and the catalogs as it takes it.
  processor.processMessages(entry.messages as Parameters<MessageProcessor["processMessages"]>[0]);
  return processor;
}

function Replay({ entry, onAction }: { entry: Case; onAction?: ActionListener }) {
  // The processor is the case's, made once: a new case is a new element (see Preview).
  const [processor] = useState(() => replay(entry, onAction));
  return <Surfaces processor={processor} />;
}

/**
 * One case, or every case one after the other. `onAction` receives the actions the surfaces
 * send, as an app would forward them to its agent.
 */
export function Preview({ name, onAction }: { name?: string; onAction?: ActionListener }) {
  const entries = name === undefined ? CASES : CASES.filter((entry) => entry.name === name);
  if (entries.length === 0) throw new Error(`There is no case named ${name}`);
  return entries.map((entry) => (
    <section key={entry.name} data-case={entry.name}>
      <Replay entry={entry} onAction={onAction} />
    </section>
  ));
}
