// Renders every active A2UI surface of a MessageProcessor with A2uiSurface. Kept apart from
// preview.tsx so mcp-app.tsx does not pull the recorded preview cases or A2UI's full basic
// catalog into its module graph.

import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import type { MessageProcessor, SurfaceModel } from "@a2ui/web_core";
import { useEffect, useState } from "react";

export type Processor = MessageProcessor<ReactCatalogComponent>;

/** The surfaces of a processor, as they are created and deleted. */
function useSurfaces(processor: Processor) {
  const [surfaces, setSurfaces] = useState<SurfaceModel<ReactCatalogComponent>[]>(() => [
    ...processor.model.surfacesMap.values(),
  ]);
  useEffect(() => {
    const sync = () =>
      setSurfaces((before) => {
        const now = [...processor.model.surfacesMap.values()];
        const same =
          now.length === before.length && now.every((surface, index) => surface === before[index]);
        return same ? before : now;
      });
    const created = processor.onSurfaceCreated(sync);
    const deleted = processor.onSurfaceDeleted(sync);
    // An effect runs some time after the render that read the surfaces, and a message that came
    // in between was told to nobody.
    sync();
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
