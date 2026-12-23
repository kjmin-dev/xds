// Finds the options a component takes and never reads. The compilers do not: a builder's setter
// uses the field it stores to, a widget's field and a TypeScript prop are public, and a parameter
// of a composable is only a warning. The API contract tests do not either: they read names.
//
// It reads the text of the sources, not their syntax trees, so it takes any mention that could be
// a read for one. What it reports is never read; what it lets pass may still be.

export type Source = { path: string; text: string };

/** Without comments and strings, in which a name is no use of it. */
function code(text: string): string {
  return (
    text
      // Strings first: "image/*" opens no comment, and "https://" is none.
      .replace(/"(?:[^"\\\n]|\\.)*"/g, (quoted) =>
        // What a template holds is code: Swift's \(name), Kotlin's $name, Rust's {name}.
        /[\\$]\(?\{?\w|\{\w+/.test(quoted) ? quoted : '""',
      )
      .replace(/\/\*[\s\S]*?\*\//g, " ")
      .replace(/\/\/.*$/gm, " ")
  );
}

/** The text between the bracket at `from` and the one that closes it. */
function enclosed(text: string, from: number): string {
  const open = text[from] ?? "";
  const close = { "(": ")", "{": "}", "<": ">" }[open];
  let depth = 0;
  for (let index = from; index < text.length; index++) {
    if (text[index] === open) depth++;
    else if (text[index] === close && --depth === 0) return text.slice(from + 1, index);
  }
  return text.slice(from + 1);
}

/** The files a Rust module is made of: its own, and those of the modules under it. */
function moduleOf({ path }: Source, sources: readonly Source[]): string {
  const under = path.replace(/\.rs$/, "/");
  return sources
    .filter((source) => source.path === path || source.path.startsWith(under))
    .map((source) => code(source.text))
    .join("\n");
}

/** The bodies of the `impl` blocks of a Rust type. */
function implsOf(text: string, type: string): string {
  const blocks = text.matchAll(
    new RegExp(`\\bimpl(?:<[^>]*>)? (?:[^{;]* for )?${type}\\b[^{;]*\\{`, "g"),
  );
  return [...blocks].map((block) => enclosed(text, block.index + block[0].length - 1)).join("\n");
}

/** Fields that a builder's method of the same name sets. */
function rust(source: Source, sources: readonly Source[]): string[] {
  const own = code(source.text);
  const whole = moduleOf(source, sources);
  const others = sources.filter(({ path }) => path !== source.path);
  const structs = [...own.matchAll(/\bstruct ([A-Z]\w*)[^{;(]*\{/g)].map((struct) => ({
    type: struct[1] ?? "",
    fields: [
      ...enclosed(own, struct.index + struct[0].length - 1).matchAll(
        /^\s*(pub(?:\([^)]*\))? )?(\w+):/gm,
      ),
    ].map(([, shared, name = ""]) => ({ name, shared: shared !== undefined })),
  }));
  const found: string[] = [];
  for (const { type, fields } of structs) {
    const impls = implsOf(whole, type);
    // A component is drawn by a method of its own, which reads what it was given.
    const drawn = new RegExp(`\\bimpl (?:RenderOnce|IntoElement) for ${type}\\b`).test(whole);
    for (const { name, shared } of fields) {
      if (!new RegExp(`\\bfn ${name}\\b[^{;]*\\bmut self\\b`).test(impls)) continue;
      const twins = structs.some((other) => {
        return other.type !== type && other.fields.some((field) => field.name === name);
      });
      // `.name` that is neither a call nor the left side of an assignment.
      const reads = (of: string) => new RegExp(`${of}\\.${name}\\b(?!\\s*(?:\\(|=[^=]))`);
      // Of two types with an option of one name, a component's own is the one of `self`.
      const read =
        drawn && twins
          ? reads("\\bself\\s*").test(impls)
          : reads("").test(whole) ||
            (shared && others.some(({ text }) => reads("").test(code(text))));
      // A pattern that takes it apart.
      const taken = new RegExp(`\\b(?:Self|${type})\\s*\\{[^{}]*\\b${name}\\b[^{}]*\\}\\s*=`);
      if (!read && !taken.test(whole)) found.push(`${type}.${name}`);
    }
  }
  return found;
}

/** Fields of a widget or an item that its constructor sets. */
function dart(source: Source, sources: readonly Source[]): string[] {
  const own = code(source.text);
  const found: string[] = [];
  for (const type of own.matchAll(/\bclass ([A-Z]\w*)[^{;]*\{/g)) {
    const body = enclosed(own, type.index + type[0].length - 1);
    for (const [, name = ""] of body.matchAll(/^ {2}final [^;=(]+ (\w+);/gm)) {
      if (!new RegExp(`\\bthis\\.${name}\\b`).test(body)) continue;
      const rest = own
        .replaceAll(new RegExp(`\\bthis\\.${name}\\b`, "g"), "")
        .replaceAll(new RegExp(`\\bfinal [^;=(]+ ${name};`, "g"), "")
        // The name of an argument.
        .replaceAll(new RegExp(`\\b${name}\\s*:`, "g"), "");
      if (new RegExp(`\\b${name}\\b`).test(rest)) continue;
      const elsewhere = new RegExp(`\\.${name}\\b`);
      if (sources.some(({ path, text }) => path !== source.path && elsewhere.test(code(text)))) {
        continue;
      }
      found.push(`${type[1]}.${name}`);
    }
  }
  return found;
}

/** Private properties that an initializer sets: nothing outside the file can read them. */
function swift(source: Source): string[] {
  const own = code(source.text);
  const found: string[] = [];
  for (const type of own.matchAll(/\bstruct (\w+)[^{]*\{/g)) {
    const body = enclosed(own, type.index + type[0].length - 1);
    for (const [, name = ""] of body.matchAll(/^\s*private let (\w+):/gm)) {
      const set = new RegExp(`\\bself\\.${name} = `);
      if (!set.test(body)) continue;
      const rest = own
        .replaceAll(new RegExp(`\\bself\\.${name} = .*`, "g"), "")
        .replaceAll(new RegExp(`\\b${name}\\s*:`, "g"), "");
      if (!new RegExp(`\\b${name}\\b`).test(rest)) found.push(`${type[1]}.${name}`);
    }
  }
  return found;
}

/** Parameters of the public composables. */
function kotlin(source: Source): string[] {
  const own = code(source.text);
  const found: string[] = [];
  for (const fun of own.matchAll(/@Composable\s+fun (?:\w+\.)?([A-Z]\w*)\(/g)) {
    const from = fun.index + fun[0].length - 1;
    const parameters = enclosed(own, from);
    const after = own.slice(from + parameters.length + 2);
    const body = after.trimStart().startsWith("{") ? enclosed(after, after.indexOf("{")) : after;
    for (const [declared, name = ""] of parameters.matchAll(/^\s*(\w+): /gm)) {
      const uses = `${parameters.replace(declared, "")}\n${body}`.replaceAll(
        new RegExp(`\\b${name} = `, "g"),
        "",
      );
      if (!new RegExp(`\\b${name}\\b`).test(uses)) found.push(`${fun[1]}.${name}`);
    }
  }
  return found;
}

/** Props of a React Native component that takes them one by one. */
function react(source: Source): string[] {
  const own = code(source.text);
  const found: string[] = [];
  for (const type of own.matchAll(/\btype (\w+)Props = (?:[^{;=]*& )?\{/g)) {
    // Props handed on whole are read where they arrive.
    if (/\.\.\.\w*(?:rest|props)\b/i.test(own)) continue;
    const props = enclosed(own, type.index + type[0].length - 1);
    for (const [, name = ""] of props.matchAll(/^ {2}(?:readonly )?(\w+)\??:/gm)) {
      if ([...own.matchAll(new RegExp(`\\b${name}\\b`, "g"))].length < 2) {
        found.push(`${type[1]}.${name}`);
      }
    }
  }
  return found;
}

const READERS: Record<string, (source: Source, sources: readonly Source[]) => string[]> = {
  dart,
  kt: kotlin,
  rs: rust,
  swift,
  tsx: react,
};

/** Every option of `sources`, the components of one client, that nothing reads: `file Type.name`. */
export function unreadOptions(sources: readonly Source[]): string[] {
  return sources.flatMap((source) => {
    const read = READERS[source.path.split(".").at(-1) ?? ""];
    return (read?.(source, sources) ?? []).map((option) => `${source.path} ${option}`);
  });
}
