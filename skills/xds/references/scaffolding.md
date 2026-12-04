# Scaffolding, clients, and themes

## Create a project

```sh
xds create my-app --name orbit --targets web-react,kotlin-compose --theme ocean --json
```

- `--name` must start with a lowercase ASCII letter followed by lowercase letters or digits. It replaces the `acme` placeholder throughout the project (`@orbit/ui`, `orbit-ui`, `--orbit-color-*`, `orbit.tokens`).
- `--targets` accepts a comma-separated list of target IDs from `xds list` (`web-react`, `web-solid`, `web-vue`, `web-svelte`, `desktop-electron`, `desktop-tauri`, `desktop-gpui`, `mobile-react-native`, `kotlin-compose`, `dart-flutter`), or `all`. The web targets can be combined in one project.
- Pass `--dry-run` first to preview the files that would be generated without writing to disk.
- `--theme-file brand.json`, in place of `--theme`, starts the project with a theme file, the one `xds check-theme` and `xds export-theme` take. It is checked before anything is written, and the command fails with the contrast failures if it does not pass. In the JSON output, `themeTokens` lists the token files it changed.
- In non-interactive environments, `--name` and `--targets` are required unless `--yes` is passed. `--yes` fills in what is missing with the defaults: the directory name, the default targets (only `web-react`; `xds list --json` marks them with `"default": true`), and the default theme. Pass `--targets` for any other client. Passing `--json` always disables interactive prompts.

After scaffolding, initialize the project directory:

```sh
mise trust
mise install
mise run fmt      # once, when the project has a fmt task: the new name changes line lengths and import order
mise run check
```

The `nextSteps` field in the JSON output lists the exact initialization commands for the selected targets.

## Add a client later

```sh
xds add desktop-gpui --json
```

Run this command from the project root, or pass `--project <dir>`. It writes all files belonging to the new client stack. Shared configuration files such as `mise.toml` are updated in place only if they have not been modified since the project was created; otherwise, the updated file is written alongside the existing one as `<file>.xds-new` and reported in the `conflicts` array. Merge any conflicts manually and delete the `.xds-new` files.

## Remove a client

```sh
xds remove desktop-gpui --dry-run --json
xds remove desktop-gpui --json
```

It deletes the files only that client had, as long as the project has not changed them; a changed file stays and is listed in `kept`. Shared files are rewritten without the client's lines, or get a `<file>.xds-new` beside them (`conflicts`) when the project changed them. A web target cannot go while a desktop shell runs it.

## Upgrade to a newer xds

```sh
xds diff --name-only --json
xds upgrade --dry-run --json
xds upgrade --json
```

It compares the project with what the version in `.xds.json` (`xds`) and this version write for it. A file the project did not change takes the new version (`updated`, `added`, `deleted`); a file both changed keeps the project's, with the new version beside it as `<file>.xds-new` (`conflicts`); a file the new version no longer writes but the project changed stays (`kept`). The older version's binary is downloaded from its GitHub release; offline, pass it with `--from <binary>`. Afterwards run `mise install`, `pnpm install` and `mise run tokens`, and merge the `.xds-new` files.

## Switch the theme

```sh
xds theme sunset --json        # or, without xds: mise run theme sunset
```

Each theme defines an accent color ramp and a neutral color ramp in `design/themes/<name>.json`. Applying a theme updates those two ramps in `design/tokens/palette.json` and regenerates the platform token files. In the JSON output, the `tokens` field is `regenerated` when the token files were rebuilt, or `stale` if Node was unavailable (in which case you should run `mise run tokens`).

## Make a theme

Do not choose theme hex colors by hand. Generate new themes from the reference theme so that all WCAG contrast ratios are preserved:

```sh
node tools/design-build/src/make-theme.ts coral --hue 25 --description "Warm coral."
mise run theme coral
```

`--chroma` and `--neutral-chroma` scale the saturation of the accent and neutral ramps (where 1 matches the reference theme's saturation and 0 produces pure grey). `--neutral-hue` sets a separate hue angle for the neutral ramp instead of using the accent hue.
