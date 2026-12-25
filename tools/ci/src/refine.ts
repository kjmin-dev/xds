// What a change to a file asks of CI, by what changed in it, where the path alone asks for more
// than the change can reach (affected.ts).
//
// A macOS runner is the one thing CI waits for: GitHub hands one out at once, or after five or ten
// minutes, or not at all, and then the job fails. So a file that nearly every change touches does
// not ask for one unless what changed in it is what the macOS job reads. Whatever cannot be told
// apart here keeps every job its path asks for.

/** The jobs of ci.yml by id, each with its text, and the text outside them. */
export function workflowJobs(yaml: string): { jobs: Map<string, string>; rest: string } {
  const start = yaml.search(/^jobs:\n/m);
  if (start === -1) return { jobs: new Map(), rest: yaml };
  const body = yaml.slice(start);
  const heads = [...body.matchAll(/^ {2}([a-z0-9-]+):\n/gm)];
  const jobs = new Map<string, string>();
  for (const [index, head] of heads.entries()) {
    jobs.set(head[1] ?? "", body.slice(head.index, heads[index + 1]?.index ?? body.length));
  }
  return { jobs, rest: yaml.slice(0, start) };
}

/**
 * The ids of the jobs whose text differs between two versions of ci.yml, or undefined when more
 * than single jobs changed. A comment above a job is text of the job before it, which costs a run
 * of that job and hides nothing.
 */
export function changedWorkflowJobs(before: string, after: string): string[] | undefined {
  const [a, b] = [workflowJobs(before), workflowJobs(after)];
  if (a.jobs.size === 0 || b.jobs.size === 0 || a.rest !== b.rest) return undefined;
  const ids = new Set([...a.jobs.keys(), ...b.jobs.keys()]);
  return [...ids].filter((id) => a.jobs.get(id) !== b.jobs.get(id));
}

type Contract = {
  components?: {
    clients?: Record<string, unknown>;
    differences?: { clients?: string[] }[];
    api?: Record<string, Record<string, { names?: Record<string, unknown> }>>;
    [key: string]: unknown;
  }[];
  [key: string]: unknown;
};

/**
 * design/components.json as `client` sees it: without the components it does not have, the other
 * clients' sources and names, and the differences that name other clients only. The rest stays, in
 * the order of the file, which the clients' tests hold as well.
 */
export function contractOf(client: string, json: string): string {
  const contract = JSON.parse(json) as Contract;
  const only = (record: Record<string, unknown> | undefined) =>
    record && Object.fromEntries(Object.entries(record).filter(([key]) => key === client));
  const components = (contract.components ?? [])
    .filter((component) => component.clients?.[client] !== undefined)
    .map((component) => ({
      ...component,
      clients: only(component.clients),
      differences: component.differences?.filter(
        (difference) => !difference.clients || difference.clients.includes(client),
      ),
      api:
        component.api &&
        Object.fromEntries(
          Object.entries(component.api).map(([section, entries]) => [
            section,
            Object.fromEntries(
              Object.entries(entries).map(([name, entry]) => [
                name,
                entry.names ? { ...entry, names: only(entry.names) } : entry,
              ]),
            ),
          ]),
        ),
    }));
  return JSON.stringify({ ...contract, components });
}

/** Whether two versions of a file differ in the version of the release that they name, and only there. */
export function onlyReleaseVersion(before: string, after: string): boolean {
  const [a, b] = [before.split("\n"), after.split("\n")];
  if (a.length !== b.length) return false;
  const changed = a.flatMap((line, index) => (line === b[index] ? [] : [[line, b[index] ?? ""]]));
  const version = /\b\d+\.\d+\.\d+\b/g;
  const versions = (line = "") => line.match(version)?.join() ?? "";
  const [from, to] = [versions(changed[0]?.[0]), versions(changed[0]?.[1])];
  return changed.every(
    ([old = "", next = ""]) =>
      /^\s*(?:"?(?:version|contractVersion)"?\s*[:=])/.test(old) &&
      old.replace(version, "") === next.replace(version, "") &&
      versions(old) === from &&
      versions(next) === to,
  );
}

/**
 * What Cargo.lock pins for a package of the workspace: its dependencies, theirs and so on, each as
 * the lockfile has it. The workspace's own packages, which have no source, count for their
 * dependencies and not for their version, which every release changes.
 */
export function lockedFor(name: string, lock: string): string {
  const packages = new Map<string, string[]>();
  for (const block of lock.split(/^\[\[package\]\]\n/m).slice(1)) {
    const id = /^name = "([^"]+)"/m.exec(block)?.[1] ?? "";
    const own = !/^source = /m.test(block);
    const text = own ? block.replace(/^version = .*\n/m, "") : block;
    packages.set(id, [...(packages.get(id) ?? []), text.trim()]);
  }
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const block of packages.get(id) ?? []) {
      const list = /^dependencies = \[\n([\s\S]*?)^\]/m.exec(block)?.[1] ?? "";
      // An entry is a name, with the version behind it where the lockfile has several.
      for (const [, dependency = ""] of list.matchAll(/"([^" ]+)/g)) visit(dependency);
    }
  };
  visit(name);
  return [...seen]
    .toSorted((a, b) => (a < b ? -1 : 1))
    .flatMap((id) => packages.get(id) ?? [])
    .join("\n\n");
}
