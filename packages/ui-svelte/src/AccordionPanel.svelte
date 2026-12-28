<!--
  @component
  An Accordion item's body. Its height moves between zero and the height of what it holds, and
  it is hidden only once it has finished closing. Only for Accordion: the index does not export
  it.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { createPanel } from "./panel.svelte.ts";

  let {
    id,
    labelledBy,
    open,
    onFind,
    children,
  }: { id: string; labelledBy: string; open: boolean; onFind: () => void; children: Snippet } =
    $props();

  const panel = createPanel(
    () => open,
    () => onFind(),
  );
</script>

<!-- A group: a region is a landmark, and a page of accordions would fill the list of landmarks.
     A closed one is left out of the accessibility tree as soon as it starts closing;
     `hidden="until-found"` alone leaves the empty group in it. A group, not a fieldset: it is the
     body of a disclosure, not a set of form fields. -->
<div
  {id}
  {@attach panel.toggle}
  {@attach panel.find}
  hidden={panel.hidden}
  role="group"
  aria-labelledby={labelledBy}
  aria-hidden={open ? undefined : "true"}
  data-state={open ? "open" : "closed"}
  class="acme-accordion__panel"
>
  <div class="acme-accordion__body">{@render children()}</div>
</div>
