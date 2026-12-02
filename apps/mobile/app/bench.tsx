// Measures what the components cost to render, so that a change to them can be compared before
// and after: `/bench?case=rerender`, `accordion`, `select` or `calendar`. A case starts by
// itself, and ends with one `XDS_BENCH` line, on the screen and in the log. The cases and what
// each one measures are in docs/react-native-library.md.
//
// `/bench?case=rerender&app=plain` draws the screen as an app without React Compiler does. The
// other cases have one form. An address that differs in anything, such as `&run=2`, starts the
// case again.

import { useLocalSearchParams } from "expo-router";
import { Bench } from "../src/Bench.tsx";

export default function BenchScreen() {
  const params = useLocalSearchParams<{ case?: string; app?: string; run?: string }>();
  return (
    <Bench
      // A screen that is open keeps its state when its address changes.
      key={`${params.case}-${params.app}-${params.run}`}
      name={params.case}
      compiled={params.app !== "plain"}
    />
  );
}
