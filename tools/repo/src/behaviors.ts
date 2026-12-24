// What holds a component to what it does, and not only to the names of its options. The contract
// lists each behavior under the component's `behaviors`; a client proves one with a test that
// carries the comment `behavior: <Component>.<key>`. The API contract tests cannot do this: they
// read signatures, and a builder that takes an option and drops it has the right signature.

export type Difference = { clients?: string[]; input?: string; behavior?: string; kind: string };

export type BehaviorComponent = {
  name: string;
  clients: Record<string, unknown>;
  behaviors?: Record<string, { note: string; clients?: string[] }>;
  differences?: Difference[];
};

/** The four web libraries run the same checks, so they prove a behavior once, together. */
const WEB = ["web-react", "web-solid", "web-vue", "web-svelte"];

/** TSX draws nothing of its own: it calls the builders that rust-nsh's tests hold. */
const HELD_ELSEWHERE = new Set(["ts-nsh"]);

/** Where the tests of each client are, as path prefixes and what a test file's name ends in. */
export const TEST_SOURCES: Record<string, { roots: string[]; files: RegExp }> = {
  "dart-flutter": { roots: ["flutter/ui/test"], files: /_test\.dart$/ },
  // Unit tests in Rust stand in the file of what they test.
  "desktop-gpui": { roots: ["crates/acme-ui/src", "crates/acme-ui/tests"], files: /\.rs$/ },
  "ios-swiftui": { roots: ["swift/ui/Tests"], files: /\.swift$/ },
  "kotlin-compose": {
    roots: ["kotlin/ui/src/jvmTest", "kotlin/ui/src/commonTest"],
    files: /\.kt$/,
  },
  "mobile-react-native": {
    roots: ["packages/ui-native/src", "packages/ui-native/test"],
    files: /\.test\.tsx?$/,
  },
  "rust-nsh": { roots: ["crates/acme-ui-nsh/src", "crates/acme-ui-nsh/tests"], files: /\.rs$/ },
  web: { roots: ["packages/ui-core/test", "packages/ui-core/src"], files: /\.ts$/ },
};

const MARK = /\bbehavior: ([A-Z]\w*\.\w+)/g;

/** The behaviors a client's test sources say they prove. */
export function provenIn(sources: readonly string[]): Set<string> {
  return new Set(sources.flatMap((source) => [...source.matchAll(MARK)].map((m) => m[1] ?? "")));
}

/** The clients that have to prove a component's behaviors, the web libraries as one. */
function clientsOf(component: BehaviorComponent): string[] {
  const own = Object.keys(component.clients).filter((id) => !HELD_ELSEWHERE.has(id));
  const native = own.filter((id) => !WEB.includes(id));
  return own.length === native.length ? native : ["web", ...native];
}

export function behaviorProblems(
  components: readonly BehaviorComponent[],
  proven: Readonly<Record<string, ReadonlySet<string>>>,
): string[] {
  const problems: string[] = [];
  const known = new Set<string>();
  for (const component of components) {
    const all = clientsOf(component);
    for (const [key, behavior] of Object.entries(component.behaviors ?? {})) {
      const id = `${component.name}.${key}`;
      known.add(id);
      const unknown = (behavior.clients ?? []).filter((client) => !all.includes(client));
      if (unknown.length > 0) problems.push(`${id} names ${unknown.join(", ")}, without it`);
      const without = new Set(
        (component.differences ?? [])
          .filter((difference) => difference.behavior === key)
          .flatMap((difference) => difference.clients ?? [])
          .map((client) => (WEB.includes(client) ? "web" : client)),
      );
      for (const client of behavior.clients ?? all) {
        if (without.has(client) || proven[client]?.has(id)) continue;
        problems.push(`${client} has no test marked "behavior: ${id}"`);
      }
    }
    for (const { behavior } of component.differences ?? []) {
      if (behavior && !component.behaviors?.[behavior]) {
        problems.push(`a difference of ${component.name} names the unknown behavior ${behavior}`);
      }
    }
  }
  // A mark left behind by a renamed behavior would look like a proof of nothing.
  for (const [client, marks] of Object.entries(proven)) {
    for (const id of marks) {
      if (!known.has(id)) problems.push(`${client} proves ${id}, which the contract does not list`);
    }
  }
  return problems.toSorted();
}

/**
 * Options a Rust builder takes and drops: `let _label = self.label;`, `let _ = (&self.a, &self.b);`.
 * Clippy reads both as used.
 */
export function droppedOptions(source: string): { line: number; text: string }[] {
  return source
    .split("\n")
    .flatMap((text, index) =>
      /^\s*let _\w*(?:: [^=]+)? = \(?&?self\.\w+/.test(text)
        ? [{ line: index + 1, text: text.trim() }]
        : [],
    );
}
