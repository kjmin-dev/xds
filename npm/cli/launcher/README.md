# @xds/cli

Command-line tool and stdio MCP server for [xds](https://xds.studiocyf.app): scaffold cross-platform design-system projects, inspect tokens and components, validate and export themes, eject web components, and expose the same commands to coding agents over MCP.

## Install

```sh
npm install --global @xds/cli
xds --version
```

Or run without installing globally:

```sh
npx @xds/cli create my-app
```

`@xds/cli` is a small launcher. The native binary comes from an optional platform package that npm selects by OS and CPU: `@xds/cli-darwin-arm64`, `@xds/cli-darwin-x64`, `@xds/cli-linux-arm64`, `@xds/cli-linux-x64`, or `@xds/cli-win32-x64` (Windows on Arm runs `win32-x64` under emulation).

## MCP server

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
