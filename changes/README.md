# Changes waiting for a release

Each file here is an entry of the next release's section of [CHANGELOG.md](../CHANGELOG.md). A pull request that changes what an app, a library user or a release sees adds its own file, named after what it changes (`table.md`, `gpui-rtl.md`), so that no two pull requests write to the same file.

A file holds one entry, or a few that belong together, in the form of the changelog's:

```md
- **Table** — A new component on every client: rows of data under column headers, …
```

An entry starts with `- **Topic** —`: the component, the library (`React Native library`, `GPUI library`) or the part of the project (`Release`, `CLI`, `Docs`) it is about. Its other lines, if any, are indented, and it has no blank lines. To change an entry that has not been released yet, edit its file.

Before tagging a release, `mise run release:changelog` writes every entry into `CHANGELOG.md` under the version of `cli/Cargo.toml`, ordered by topic, and deletes the files; commit both. `node tools/repo/src/changelog.ts notes` prints what it would write, and `mise run check:changelog` fails on a file that is not an entry.
