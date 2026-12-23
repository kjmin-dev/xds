<!--
  @component
  A component node, drawn with the library's component of its name. A prop that takes a node
  (NODE_PROPS) or draws one (isRender), and the children, reach the component as snippets of the
  same names, whether they hold a node or text; every other prop is resolved from the state where the component reads it,
  and once if it reads nothing from the state.
-->
<script lang="ts">
  import {
    type ComponentName,
    type ComponentNode,
    type Host,
    isRender,
    isStatic,
    NODE_PROPS,
    resolve,
  } from "@acme/ui-core/preview";
  import { type Component, getContext, type Snippet, untrack } from "svelte";
  import { COMPONENTS, COMPONENTS_KEY, type PreviewComponents } from "./components.ts";
  import Snippets from "./Snippets.svelte";

  let { node, host }: { node: ComponentNode; host: Host<Snippet> } = $props();

  const nodeProps: Partial<Record<ComponentName, readonly string[]>> = NODE_PROPS;

  // The props by kind. A node is drawn once: a new node is a new component.
  function split({ name, props: given, children }: ComponentNode, host: Host<Snippet>) {
    const values: Record<string, unknown> = {};
    const slots: (readonly [string, unknown])[] = [];
    const takesNode = nodeProps[name] ?? [];
    // Only the keys the data has: a control tells whether it is controlled by whether `value`
    // or `checked` is passed at all, so one the data leaves out is not passed as `undefined`.
    for (const [key, value] of Object.entries(given)) {
      // A snippet only for what the data gives: a prop left undefined stays unset.
      if ((takesNode.includes(key) || isRender(key)) && value !== undefined)
        slots.push([key, value]);
      else if (isStatic(value, key)) values[key] = resolve(value, key, host);
      // Read again each time the component reads it, as Svelte reads a prop written inline.
      else
        Object.defineProperty(values, key, {
          get: () => resolve(value, key, host),
          enumerable: true,
        });
    }
    const [only, ...more] = children;
    if (only !== undefined) slots.push(["children", more.length === 0 ? only : children]);
    return { values, slots };
  }

  const { values, slots } = untrack(() => split(node, host));
  const components = getContext<PreviewComponents | undefined>(COMPONENTS_KEY);
</script>

<Snippets
  component={(components?.[node.name] ?? COMPONENTS[node.name]) as Component<
    Record<string, unknown>
  >}
  props={values}
  {slots}
  {host}
/>
