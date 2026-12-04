# @xds/cli

![xds — One design system across different stacks](https://xds.studiocyf.app/og-image.png)

[Documentation](https://xds.studiocyf.app/cli/install/) · [Commands](https://xds.studiocyf.app/cli/commands/) · [MCP & Agents](https://xds.studiocyf.app/cli/agents/) · [GitHub](https://github.com/kjmin-dev/xds)

Command-line tool and stdio Model Context Protocol (MCP) server for [xds](https://xds.studiocyf.app): scaffold cross-platform design-system repositories across React, Solid, Vue, Svelte, React Native, Compose Multiplatform, Flutter, SwiftUI, and GPUI; inspect DTCG tokens and component contracts; check WCAG contrast and export custom themes; and eject web components into your app.

## Install

```sh
npm install --global @xds/cli
xds --version
```

Or run directly without installing globally:

```sh
npx @xds/cli create my-app
```

`@xds/cli` is a lightweight launcher. The native binary comes from an optional platform package that npm selects by OS and CPU: `@xds/cli-darwin-arm64`, `@xds/cli-darwin-x64`, `@xds/cli-linux-arm64`, `@xds/cli-linux-x64`, or `@xds/cli-win32-x64` (Windows on Arm runs `win32-x64` under emulation).

## Common commands

```sh
xds create my-app --targets web-react,kotlin-compose --theme ocean
xds tokens button.primary --json
xds components Button --json
xds contrast text.secondary background.surface
xds check-theme brand.json
xds export-theme brand.json --format css
xds eject Button
```

## MCP server for coding agents

Run the stdio Model Context Protocol server without installing globally:

```sh
claude mcp add xds -- npx -y @xds/cli@latest mcp
```

```json
{ "mcpServers": { "xds": { "command": "npx", "args": ["-y", "@xds/cli@latest", "mcp"] } } }
```

Or point to a global install:

```json
{ "mcpServers": { "xds": { "command": "xds", "args": ["mcp"] } } }
```

## Updating

Check for or install a newer release:

```sh
xds self-update --check
xds self-update
```

Or update directly through npm:

```sh
npm install --global @xds/cli@latest
```

## Documentation

- [Install xds](https://xds.studiocyf.app/cli/install/) (npm, installer scripts, and building from source)
- [Commands](https://xds.studiocyf.app/cli/commands/)
- [For scripts and agents](https://xds.studiocyf.app/cli/agents/)
- [xds as a library](https://xds.studiocyf.app/libraries/overview/)
