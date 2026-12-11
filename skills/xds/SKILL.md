---
name: xds
description: Work with the xds cross-platform design system—one set of DTCG design tokens and a shared component contract across React, Solid, Vue, and Svelte on the web, GPUI desktop, React Native, Compose Multiplatform, and Flutter (plus Electron and Tauri desktop shells). Use when consuming published xds libraries (checking or exporting custom themes, ejecting web components, inspecting tokens or component options) or when working in a scaffolded xds repository (scaffolding with the xds CLI, adding or removing clients, switching themes, editing tokens, adding components across clients, or checking previews).
license: MIT
---

# xds

One design system across different frameworks and languages. xds keeps DTCG design tokens, WCAG contrast checks, and a declared component contract aligned across eight implementations (React, Solid, Vue, Svelte, GPUI, React Native, Compose Multiplatform, and Flutter) while each app keeps its own stack, screens, and business logic.

xds is used in two ways:

- **Published libraries** — installed from npm (`@xds/react`, `@xds/solid`, `@xds/vue`, `@xds/svelte`, `@xds/react-native`, `@xds/tokens`, `@xds/a2ui-react`), Maven Central (`io.github.kjmin-dev:xds-ui`), crates.io (`xds-ui`, `xds-tokens`), and pub.dev (`xds_ui`), customized with runtime themes (`xds check-theme`, `xds export-theme`), `Defaults`/`Labels`, and `xds eject` on the four web libraries.
- **Scaffolded repositories** — created with `xds create`, storing design tokens in `design/tokens` and compiling platform files for only the selected clients.

## Start here

1. In a scaffolded repository, read `AGENTS.md` at the repository root to see which client stacks and commands the project includes.
2. Query the CLI instead of reading design files by hand. Every command supports `--json`.

| Question | Command |
| --- | --- |
| Which clients and themes are available? | `xds list --json` |
| What are a token's resolved values in light and dark modes? | `xds tokens <query> --json` (or `--tier semantic`; always filter to keep output small) |
| Which components exist, and where is each implemented? | `xds components --json` (compact summary; `--full` for all fields), `xds components Button --client web-react --code --json` |
| Does a foreground/background color pair meet WCAG contrast requirements? | `xds contrast text.secondary background.surface --min 4.5 --json` |
| Does a custom theme file pass the token contract and contrast checks? | `xds check-theme brand.json --json` |
| How do I export a checked theme for a published library? | `xds export-theme brand.json --format css --json` (`compose`, `react-native`, `gpui`, `flutter`) |
| How do I copy a web library component into my app's source? | `xds eject Button --dry-run --json` (React, Solid, Vue, Svelte) |
| Is a scaffolded project in a valid, consistent state? | `xds doctor --json` |
| What may an agent draw with A2UI, and with which props? | `xds a2ui catalog --json` (`pointer` or `touch` for the input-specific components) |
| Will an app draw these A2UI messages, and do they keep the design system's rules? | `xds a2ui validate <file> --json`, with `xds a2ui examples --json` for streams that do |
| Is a newer version of the xds CLI and MCP server available? | `xds self-update --check --json` (run `xds self-update` to update) |

When run inside a scaffolded project directory, these commands inspect the project's own files. Outside a project (or in an app consuming published packages), they inspect the template embedded in `xds`. Avoid reading raw `design/components.json`, unfiltered `xds tokens --json`, or generated token files (`generated.rs`, `Tokens.kt`, `tokens.g.dart`, `packages/tokens/src/generated`) directly unless you are inspecting a generator change—targeted CLI queries keep context compact and prevent early compaction. Agents with shell access should call the `xds` CLI directly rather than attaching `xds mcp`. If `xds` is not installed globally, invoke it via `npx @xds/cli <command>` or fall back to reading only the targeted sections of `design/tokens/*.json` and `design/components.json`.

Exit codes: 0 for success, 1 for an execution error or failed check, 2 for invalid arguments, and 130 when an interactive prompt is cancelled. With `--json`, errors are written to stderr as `{"error": {"kind": "...", "message": "..."}}`.

## Rules that always hold (scaffolded repositories)

- Design tokens are the source of truth. Never edit generated token files directly. Edit `design/tokens`, run `mise run tokens`, and commit both the source and generated files.
- Never hardcode hex colors in screens or components. Use a semantic color token; colors needed by only one component belong in that component's group in both `color.light.json` and `color.dark.json`.
- Every foreground and background color pair rendered together must be registered in `tools/design-build/src/contrast.ts`.
- Every component, variant, size, and tone must use the same name across all clients in the project, appear in each client's design preview, and be recorded in `design/components.json`.
- During iteration, run the narrowest check for the stack you changed (see [references/verifying.md](references/verifying.md)); finish with `mise run check` (or the repository's affected check) once implementation settles.

## Tasks

Consult the guide for your specific task:

| Task | Reference |
| --- | --- |
| Scaffold a project, add a client, or switch or create a theme | [references/scaffolding.md](references/scaffolding.md) |
| Add or modify a token and register its contrast pairings | [references/tokens.md](references/tokens.md) |
| Add a component, variant, or tone across all clients | [references/components.md](references/components.md) |
| Verify a UI change in the design previews without manual interaction | [references/verifying.md](references/verifying.md) |
