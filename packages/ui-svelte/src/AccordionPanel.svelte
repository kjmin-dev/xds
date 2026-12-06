<!--
  @component
  An Accordion item's body. Its height moves between zero and the height of what it holds, and
  it is hidden only once it has finished closing. Only for Accordion: the index does not export
  it.
-->
<script lang="ts">
  import { setPanelOpen } from "@acme/ui-core";
  import { untrack, type Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";

  let {
    id,
    labelledBy,
    open,
    onFind,
    children,
  }: { id: string; labelledBy: string; open: boolean; onFind: () => void; children: Snippet } =
    $props();

  let rendered = false;
  // A page rendered on the server shows the panel before the attachment can run, so a closed one
  // starts hidden. Read once so setPanelOpen owns `hidden` from then on.
  const closedAtFirst = untrack(() => !open);
  // Again on each toggle; the next one takes over from this one.
  const toggle: Attachment<HTMLDivElement> = (panel) => {
    const stop = setPanelOpen(panel, open, rendered);
    rendered = true;
    return stop;
  };
  // Opens a collapsed panel when browser Find-in-Page matches text inside `hidden="until-found"`.
  const find: Attachment<HTMLDivElement> = (panel) => {
    const listener = () => onFind();
    panel.addEventListener("beforematch", listener);
    return () => panel.removeEventListener("beforematch", listener);
  };
</script>

<!-- A group: a region is a landmark, and a page of accordions would fill the list of landmarks.
     A closed one is left out of the accessibility tree as soon as it starts closing;
     `hidden="until-found"` alone leaves the empty group in it. A group, not a fieldset: it is the
     body of a disclosure, not a set of form fields. -->
<div
  {id}
  {@attach toggle}
  {@attach find}
  hidden={closedAtFirst || undefined}
  role="group"
  aria-labelledby={labelledBy}
  aria-hidden={open ? undefined : "true"}
  data-state={open ? "open" : "closed"}
  class="acme-accordion__panel"
>
  <div class="acme-accordion__body">{@render children()}</div>
</div>
