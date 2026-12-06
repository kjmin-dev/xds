import { mergeProps } from "@zag-js/react";

/**
 * Zag's `mergeProps` for props whose handlers read a ref. React Compiler lets such a handler be
 * handed to a hook, which by React's rules does not call it while rendering, and to no other
 * function a component calls as it renders.
 */
export const useMergedProps: typeof mergeProps = (...sets) => mergeProps(...sets);
