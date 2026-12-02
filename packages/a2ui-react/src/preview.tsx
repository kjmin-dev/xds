// The cases drawn as an app draws an agent's surfaces: each case's stream replayed through A2UI's
// MessageProcessor with the basic catalog and the xds catalogs, and its surfaces drawn with
// A2uiSurface. The development page, the documentation site and the A2UI consumer check draw
// them with this, and the browser tests replay them with `replay`.

import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { type ActionListener, MessageProcessor, type SurfaceModel } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { useEffect, useState } from "react";
import { type Case, CASES } from "./cases.ts";
import { xdsBasicCatalog, xdsCatalog, xdsPointerCatalog } from "./index.ts";

export { type Case, CASES, type Expected, type Step, type Target } from "./cases.ts";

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

export type Processor = MessageProcessor<ReactCatalogComponent>;

/** The surfaces of a processor, as they are created and deleted. */
function useSurfaces(processor: Processor) {
  const [surfaces, setSurfaces] = useState<SurfaceModel<ReactCatalogComponent>[]>(() => [
    ...processor.model.surfacesMap.values(),
  ]);
  useEffect(() => {
    const sync = () => setSurfaces([...processor.model.surfacesMap.values()]);
    const created = processor.onSurfaceCreated(sync);
    const deleted = processor.onSurfaceDeleted(sync);
    return () => {
      created.unsubscribe();
      deleted.unsubscribe();
    };
  }, [processor]);
  return surfaces;
}

/** Draws every surface of a processor. */
export function Surfaces({ processor }: { processor: Processor }) {
  return useSurfaces(processor).map((surface) => (
    <A2uiSurface key={surface.id} surface={surface} />
  ));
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
