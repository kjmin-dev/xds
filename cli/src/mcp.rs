//! `xds mcp`: a Model Context Protocol server on stdin and stdout, for agents that cannot run a
//! shell. Every tool is one of the commands with `--json`, so the two never disagree.
//!
//! Tools that write take `write`, and without it only say what they would do.

use std::path::PathBuf;

use rmcp::handler::server::router::tool::ToolRouter;
use rmcp::handler::server::wrapper::Parameters;
use rmcp::model::{CallToolResult, ContentBlock, Implementation, ServerCapabilities, ServerConfig};
use rmcp::{ServerHandler, ServiceExt as _, schemars, tool, tool_handler, tool_router};
use serde::Deserialize;
use serde_json::Value;

use crate::a2ui::{self, CatalogArgs, ExamplesArgs, McpAppArgs};
use crate::a2ui_validate;
use crate::check_theme::{self, ExportArgs, Format};
use crate::commands::{self, AddArgs, CreateArgs, RemoveArgs, ThemeArgs};
use crate::eject;
use crate::error::Error;
use crate::inspect::{self, ComponentsArgs, ContrastArgs, DoctorArgs, TokensArgs};
use crate::output::Out;
use crate::self_update;
use crate::style::Style;
use crate::upgrade::{self, UpgradeArgs};
use crate::variants::{
    self, CheckArgs as CheckVariantsArgs, ExportArgs as ExportVariantsArgs,
    Format as VariantFormat, InitArgs as InitVariantsArgs, StarterComponent, StarterPreset,
};

/// What a tool sends back: the command's JSON result, or its error message.
fn reply(result: crate::error::Result<Value>) -> CallToolResult {
    let text = |value: &Value| {
        vec![ContentBlock::text(
            serde_json::to_string_pretty(value).expect("a JSON value can be written"),
        )]
    };
    match result {
        // A check that did not pass is still an answer.
        Ok(value) | Err(Error::Failed(value)) => CallToolResult::success(text(&value)),
        Err(error) => CallToolResult::error(vec![ContentBlock::text(error.to_string())]),
    }
}

/// Nothing is printed for a person: stdout carries the protocol.
const fn out() -> Out {
    Out::new(Style::plain(), true)
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct TokensRequest {
    /// Part of a token path, such as `button` or `color.text`. Omit for every token.
    query: Option<String>,
    /// One of: palette, semantic, component, base, extension.
    tier: Option<String>,
    /// Visual variant manifest file to include custom color tokens from.
    variants: Option<PathBuf>,
    /// Project directory. Defaults to the working directory, else the built-in template.
    project: Option<PathBuf>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct ComponentsRequest {
    /// Only this client: web-react, web-solid, web-vue, web-svelte, desktop-gpui, rust-nsh,
    /// ts-nsh, mobile-react-native, dart-flutter, kotlin-compose or ios-swiftui.
    client: Option<String>,
    /// Return every component's full contract instead of the compact summary list.
    #[serde(default)]
    full: bool,
    /// Visual variant manifest file to attach under `extensions.variants`.
    variants: Option<PathBuf>,
    project: Option<PathBuf>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct ComponentRequest {
    /// Component name, such as `Button`.
    name: String,
    /// Only this client.
    client: Option<String>,
    /// Include the source code on each client.
    #[serde(default)]
    code: bool,
    /// Visual variant manifest file to attach under `extensions.variants`.
    variants: Option<PathBuf>,
    project: Option<PathBuf>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct ContrastRequest {
    /// Hex color (`#4f46e5`) or color token (`text.secondary`).
    foreground: String,
    /// Hex color or color token (`background.surface`).
    background: String,
    /// Required ratio: 4.5 for text, 3 for large text and UI parts.
    min: Option<f64>,
    /// Visual variant manifest file to resolve custom color tokens from.
    variants: Option<PathBuf>,
    project: Option<PathBuf>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct ProjectRequest {
    project: Option<PathBuf>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct CreateRequest {
    /// Web target to run in the new desktop shells.
    wrap: Option<String>,
    /// Where to create the project.
    directory: PathBuf,
    /// Lowercase letters and digits, starting with a letter.
    name: String,
    /// Target ids, or `["all"]`.
    targets: Vec<String>,
    theme: Option<String>,
    /// A theme file, as `xds check-theme` takes it, instead of `theme`: the project starts with it.
    theme_file: Option<PathBuf>,
    /// A visual variant manifest file (`design/variants.json`), checked against the theme before writing.
    variants_file: Option<PathBuf>,
    /// Display name. Defaults to the name, capitalized.
    title: Option<String>,
    /// Write the files. Without it this is a dry run.
    #[serde(default)]
    write: bool,
    /// Allow a directory that is not empty.
    #[serde(default)]
    force: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct AddRequest {
    /// Web target to run in the new desktop shells.
    wrap: Option<String>,
    targets: Vec<String>,
    project: Option<PathBuf>,
    /// Write the files. Without it this is a dry run.
    #[serde(default)]
    write: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct RemoveRequest {
    targets: Vec<String>,
    project: Option<PathBuf>,
    /// Delete and rewrite the files. Without it this is a dry run.
    #[serde(default)]
    write: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct UpgradeRequest {
    project: Option<PathBuf>,
    /// The xds binary of the version in the project's .xds.json, instead of its GitHub release.
    from: Option<PathBuf>,
    /// Write the files. Without it this is a dry run.
    #[serde(default)]
    write: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct ThemeRequest {
    /// Theme name, from `list`.
    name: String,
    project: Option<PathBuf>,
    /// Change the project. Without it this is a dry run.
    #[serde(default)]
    write: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct EjectRequest {
    /// Component names, such as `Button`. Components that share a source come together.
    #[serde(default)]
    components: Vec<String>,
    /// Every component.
    #[serde(default)]
    all: bool,
    /// The app directory (containing package.json, Package.swift, pubspec.yaml, build.gradle.kts
    /// or Cargo.toml).
    project: Option<PathBuf>,
    /// The library to copy from (react, solid, vue, svelte, react-native, swift, flutter, compose
    /// or gpui), when auto-detection is ambiguous or omitted.
    library: Option<String>,
    /// Where the copies go, relative to the app. Defaults to the channel's standard directory.
    dir: Option<PathBuf>,
    /// What the copies' class names start with (web libraries only). Defaults to the app's package
    /// name.
    prefix: Option<String>,
    /// Target Kotlin package for ejected Compose files.
    package: Option<String>,
    /// Copy again over a component already ejected.
    #[serde(default)]
    force: bool,
    /// Write the files. Without it this is a dry run.
    #[serde(default)]
    write: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct EjectDiffRequest {
    /// The app directory containing `xds-eject.json`.
    project: Option<PathBuf>,
    /// List only file names and change kinds without unified diffs.
    #[serde(default)]
    name_only: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct EjectUpgradeRequest {
    /// The app directory containing `xds-eject.json`.
    project: Option<PathBuf>,
    /// Overwrite conflicted local edits instead of writing `.xds-new` beside them.
    #[serde(default)]
    force: bool,
    /// Write the files. Without it this is a dry run.
    #[serde(default)]
    write: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct A2uiCatalogRequest {
    /// `core` (every client's components, the default), `pointer` or `touch`.
    name: Option<String>,
    /// Keep only these components to shrink the catalog for tighter LLM prompt budgets.
    #[serde(default)]
    only: Vec<String>,
    /// Extend the core catalog with project-defined visual variants from this manifest.
    variants: Option<PathBuf>,
    /// Application-owned A2UI catalog URI, required when `variants` is set and optional with `only`.
    catalog_id: Option<String>,
    /// Project directory to read tokens from when validating `variants`.
    project: Option<PathBuf>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct A2uiValidateRequest {
    /// The A2UI messages an agent wrote: a list of them, or the text of one (a JSON list, or a
    /// message a line).
    messages: Value,
    /// Catalog documents the surfaces may name beside the built-in ones: an extended or a
    /// narrowed catalog, as `a2ui_catalog` returns it.
    #[serde(default)]
    catalogs: Vec<Value>,
    /// Count a warning as a failure too.
    #[serde(default)]
    strict: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct A2uiExamplesRequest {
    /// One example, by its name. Omit to get every example.
    name: Option<String>,
    /// Keep the examples that draw at least one of these components.
    #[serde(default)]
    only: Vec<String>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct A2uiMcpAppRequest {
    /// `core` (default), `pointer` or `touch`.
    name: Option<String>,
    /// Draw only these components of the catalog.
    #[serde(default)]
    only: Vec<String>,
    /// The application's own ID for the catalog narrowed with `only`.
    catalog_id: Option<String>,
    /// How a press on a surface reaches the agent: `auto` (the default), `tool` or `message`.
    actions: Option<String>,
    /// Document `<title>` of the page.
    title: Option<String>,
    /// MCP Apps resource URI (`ui://...`).
    resource_uri: Option<String>,
    /// The project that installs `@xds/a2ui-react`, whose page is written.
    project: Option<PathBuf>,
    /// Return a page that imports the package, for the app's own bundler, instead.
    #[serde(default)]
    template: bool,
    /// Where to write the page. Without `write`, nothing is written.
    out: Option<PathBuf>,
    #[serde(default)]
    write: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct CheckThemeRequest {
    /// A theme file: a full theme, overrides on a preset, or an accent and neutral palette.
    file: PathBuf,
    /// Also check a visual variant manifest against this theme.
    variants: Option<PathBuf>,
    project: Option<PathBuf>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct ExportThemeRequest {
    /// A theme file: a full theme, overrides on a preset, or an accent and neutral palette.
    file: PathBuf,
    /// What to write: css (the default), compose, react-native, gpui, flutter or swift.
    format: Option<String>,
    /// The theme's name: lowercase letters, digits and hyphens. Defaults to the file's name.
    name: Option<String>,
    /// The Kotlin file's package, with the compose format.
    package: Option<String>,
    /// Also check a visual variant manifest against this theme before writing.
    variants: Option<PathBuf>,
    /// Where to write it. Without it, or without `write`, the theme comes back in the result.
    out: Option<PathBuf>,
    /// Write the file at `out`. Without it this is a dry run.
    #[serde(default)]
    write: bool,
    project: Option<PathBuf>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct CheckVariantsRequest {
    /// Visual variant manifest file (`design/variants.json` or `xds.variants.json`).
    file: PathBuf,
    /// Check against a custom theme file instead of the project or default theme.
    theme: Option<PathBuf>,
    /// Check against a named built-in theme preset.
    preset: Option<String>,
    /// Check against every built-in theme preset.
    #[serde(default)]
    all_presets: bool,
    /// Treat warnings as failures.
    #[serde(default)]
    strict: bool,
    project: Option<PathBuf>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct InitVariantsRequest {
    /// Extension identifier recorded in the manifest.
    extension_id: Option<String>,
    /// Component families to scaffold: button, badge, banner, text, card, chip, tooltip.
    #[serde(default)]
    components: Vec<String>,
    /// Starter palette preset: amber, emerald, crimson, or cobalt.
    preset: Option<String>,
    /// Output file path relative to `project` (defaults to design/variants.json or xds.variants.json).
    out: Option<PathBuf>,
    /// Project directory (defaults to current directory).
    project: Option<PathBuf>,
    /// Overwrite an existing manifest file.
    #[serde(default)]
    force: bool,
    /// Write the file. Without it this is a dry run.
    #[serde(default)]
    write: bool,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct ExportVariantsRequest {
    /// Visual variant manifest file (`design/variants.json` or `xds.variants.json`).
    file: PathBuf,
    /// Output format: web (default), css, react-native, compose, flutter, gpui, swift, or a2ui.
    format: Option<String>,
    /// Name for generated wrapper types (`<Name>Variants`).
    name: Option<String>,
    /// Web library for the `web` format: react, solid, vue, svelte, or core.
    library: Option<String>,
    /// Kotlin package name for the `compose` format.
    package: Option<String>,
    /// Application-owned A2UI catalog URI, required for the `a2ui` format.
    catalog_id: Option<String>,
    /// Check against a custom theme file before writing.
    theme: Option<PathBuf>,
    /// Check against a named built-in theme preset before writing.
    preset: Option<String>,
    /// Treat warnings as failures.
    #[serde(default)]
    strict: bool,
    /// Where to write it. Without it, or without `write`, the output comes back in the result.
    out: Option<PathBuf>,
    /// Write the file at `out`. Without it this is a dry run.
    #[serde(default)]
    write: bool,
    project: Option<PathBuf>,
}

#[derive(Debug, Deserialize, schemars::JsonSchema)]
struct SelfUpdateRequest {
    /// Specific release version to install, such as `1.2.0`. Defaults to the latest release.
    version: Option<String>,
    /// Perform the update. Without it, only checks whether a newer release is available.
    #[serde(default)]
    write: bool,
}

#[derive(Debug, Clone)]
struct Server {
    tool_router: ToolRouter<Self>,
}

#[tool_router]
#[expect(
    clippy::unused_self,
    reason = "the tool router calls every tool as a method"
)]
impl Server {
    #[tool(description = "List the client stacks (targets) and color themes.")]
    fn list(&self) -> CallToolResult {
        reply(commands::list(out()))
    }

    #[tool(description = "Design tokens with their value per mode or input device.")]
    fn tokens(&self, Parameters(request): Parameters<TokensRequest>) -> CallToolResult {
        reply(inspect::tokens(
            &TokensArgs {
                query: request.query,
                tier: request.tier,
                variants: request.variants,
                project: request.project,
            },
            out(),
        ))
    }

    #[tool(
        description = "List the components with name, purpose, and clients (compact summary by \
                       default; set `full` for the complete contract, or call `component` for one)."
    )]
    fn components(&self, Parameters(request): Parameters<ComponentsRequest>) -> CallToolResult {
        reply(inspect::components(
            &ComponentsArgs {
                name: None,
                code: false,
                full: request.full,
                client: request.client,
                variants: request.variants,
                project: request.project,
            },
            out(),
        ))
    }

    #[tool(description = "One component: options, states, tokens, source per client, differences.")]
    fn component(&self, Parameters(request): Parameters<ComponentRequest>) -> CallToolResult {
        reply(inspect::components(
            &ComponentsArgs {
                name: Some(request.name),
                code: request.code,
                full: false,
                client: request.client,
                variants: request.variants,
                project: request.project,
            },
            out(),
        ))
    }

    #[tool(description = "WCAG contrast between two colors or color tokens, per mode.")]
    fn contrast(&self, Parameters(request): Parameters<ContrastRequest>) -> CallToolResult {
        reply(inspect::contrast(
            &ContrastArgs {
                foreground: request.foreground,
                background: request.background,
                min: request.min,
                variants: request.variants,
                project: request.project,
            },
            out(),
        ))
    }

    #[tool(
        description = "The A2UI catalog of the xds components: the document an agent writes A2UI \
                       messages from. Pass `only` to filter to a smaller sub-catalog."
    )]
    fn a2ui_catalog(&self, Parameters(request): Parameters<A2uiCatalogRequest>) -> CallToolResult {
        reply(a2ui::catalog(
            &CatalogArgs {
                name: request.name,
                only: request.only,
                variants: request.variants,
                catalog_id: request.catalog_id,
                project: request.project,
            },
            out(),
        ))
    }

    #[tool(
        description = "Check A2UI messages before an app draws them: each component against its \
                       catalog, the surface's tree and function calls, and the design system's \
                       rules. Returns the findings, each with a path into the messages and what \
                       to write instead."
    )]
    fn a2ui_validate(
        &self,
        Parameters(request): Parameters<A2uiValidateRequest>,
    ) -> CallToolResult {
        reply(a2ui_validate::validate_value(
            &request.messages,
            &request.catalogs,
            request.strict,
        ))
    }

    #[tool(
        description = "Example A2UI message streams that draw the xds catalogs, each one valid: \
                       what to write an agent's own messages from. Pass `only` for the examples \
                       of some components."
    )]
    fn a2ui_examples(
        &self,
        Parameters(request): Parameters<A2uiExamplesRequest>,
    ) -> CallToolResult {
        reply(a2ui::examples(
            &ExamplesArgs {
                name: request.name,
                only: request.only,
            },
            out(),
        ))
    }

    #[tool(
        description = "The page a server serves as an MCP App (`text/html;profile=mcp-app`) to \
                       draw A2UI surfaces with xds: the one page `@xds/a2ui-react` publishes, \
                       from the project's installed package, with the app's options set. It is \
                       over a megabyte: pass `out` and `write` to have it written to a file, and \
                       the result says where. Without them the result describes the page and \
                       writes nothing."
    )]
    fn a2ui_mcp_app(&self, Parameters(request): Parameters<A2uiMcpAppRequest>) -> CallToolResult {
        // Without `write`, a file that is never read: the page is made, and only described.
        let scratch = tempfile::tempdir();
        let file = match (&request.out, request.write, &scratch) {
            (Some(path), true, _) => Some(path.clone()),
            (_, _, Ok(directory)) if !request.template => Some(directory.path().join("page.html")),
            _ => None,
        };
        let written = request.write && request.out.is_some();
        let mut result = a2ui::mcp_app(
            &McpAppArgs {
                name: request.name.unwrap_or_else(|| "core".to_owned()),
                only: request.only,
                catalog_id: request.catalog_id,
                actions: request.actions,
                title: request.title.unwrap_or_else(|| "xds MCP App".to_owned()),
                resource_uri: request
                    .resource_uri
                    .unwrap_or_else(|| "ui://xds/app".to_owned()),
                project: request.project,
                template: request.template,
                out: file,
            },
            out(),
        );
        if let Ok(value) = &mut result
            && !written
        {
            value["file"] = Value::Null;
            value["written"] = Value::Bool(false);
        }
        reply(result)
    }

    #[tool(
        description = "Check a theme file against the token contract and every contrast pairing, \
                       in both modes."
    )]
    fn check_theme(&self, Parameters(request): Parameters<CheckThemeRequest>) -> CallToolResult {
        reply(check_theme::run(
            &check_theme::Args {
                file: request.file,
                variants: request.variants,
                project: request.project,
            },
            out(),
        ))
    }

    #[tool(
        description = "Check a theme file and write it for a client: a stylesheet, a Kotlin, \
                       TypeScript, Rust, Dart or Swift file. Returns it, and writes it to `out` \
                       only when `write` is true."
    )]
    fn export_theme(&self, Parameters(request): Parameters<ExportThemeRequest>) -> CallToolResult {
        let format = match request.format.as_deref().map(|name| {
            <Format as clap::ValueEnum>::from_str(name, true).map_err(|_| {
                format!(
                    "no theme format \"{name}\": css, compose, react-native, gpui, flutter or swift"
                )
            })
        }) {
            None => Format::Css,
            Some(Ok(format)) => format,
            Some(Err(message)) => return reply(Err(Error::Message(message))),
        };
        let planned = request.out.clone().filter(|_| !request.write);
        let result = check_theme::export(
            &ExportArgs {
                file: request.file,
                name: request.name,
                format,
                package: request.package,
                variants: request.variants,
                out: request.out.filter(|_| request.write),
                project: request.project,
            },
            out(),
        );
        // A dry run says where it would have written, beside the theme it returns.
        reply(result.map(|mut value| {
            if let Some(path) = planned {
                value["would_write"] = serde_json::json!(path);
            }
            value
        }))
    }

    #[tool(
        description = "Check a visual variant manifest against the token contract and WCAG \
                       contrast pairings in light, dark, and more-contrast modes."
    )]
    fn check_variants(
        &self,
        Parameters(request): Parameters<CheckVariantsRequest>,
    ) -> CallToolResult {
        reply(variants::check(
            &CheckVariantsArgs {
                file: request.file,
                theme: request.theme,
                preset: request.preset,
                all_presets: request.all_presets,
                strict: request.strict,
                project: request.project,
            },
            out(),
        ))
    }

    #[tool(
        description = "Check a visual variant manifest and write typed variant definitions for \
                       web, css, react-native, compose, flutter, gpui, swift, or an extended a2ui \
                       catalog. Returns it, and writes to `out` only when `write` is true."
    )]
    fn export_variants(
        &self,
        Parameters(request): Parameters<ExportVariantsRequest>,
    ) -> CallToolResult {
        let format = match request.format.as_deref().map(|name| {
            <VariantFormat as clap::ValueEnum>::from_str(name, true).map_err(|_| {
                format!(
                    "no variant format \"{name}\": web, css, react-native, compose, flutter, gpui, swift or a2ui"
                )
            })
        }) {
            None => VariantFormat::Web,
            Some(Ok(format)) => format,
            Some(Err(message)) => return reply(Err(Error::Message(message))),
        };
        let planned = request.out.clone().filter(|_| !request.write);
        let result = variants::export(
            &ExportVariantsArgs {
                file: request.file,
                name: request.name,
                format,
                library: request.library,
                package: request.package,
                catalog_id: request.catalog_id,
                theme: request.theme,
                preset: request.preset,
                strict: request.strict,
                out: request.out.filter(|_| request.write),
                project: request.project,
            },
            out(),
        );
        reply(result.map(|mut value| {
            if let Some(path) = planned {
                value["would_write"] = serde_json::json!(path);
            }
            value
        }))
    }

    #[tool(
        description = "Scaffold a WCAG-checked visual variant manifest (`design/variants.json` \
                       or `xds.variants.json`) for selected components and starter palette. Dry \
                       run unless `write` is true."
    )]
    fn init_variants(
        &self,
        Parameters(request): Parameters<InitVariantsRequest>,
    ) -> CallToolResult {
        let mut parsed_components = Vec::new();
        for name in &request.components {
            match name.to_ascii_lowercase().as_str() {
                "button" => parsed_components.push(StarterComponent::Button),
                "badge" => parsed_components.push(StarterComponent::Badge),
                "banner" => parsed_components.push(StarterComponent::Banner),
                "text" => parsed_components.push(StarterComponent::Text),
                "card" => parsed_components.push(StarterComponent::Card),
                "chip" => parsed_components.push(StarterComponent::Chip),
                "tooltip" => parsed_components.push(StarterComponent::Tooltip),
                other => {
                    return reply(Err(Error::Message(format!(
                        "Unknown component \"{other}\". Choose from: button, badge, banner, text, \
                         card, chip, tooltip."
                    ))));
                }
            }
        }
        let preset = match request.preset.as_deref() {
            None => None,
            Some(name) => match name.to_ascii_lowercase().as_str() {
                "amber" => Some(StarterPreset::Amber),
                "emerald" => Some(StarterPreset::Emerald),
                "crimson" => Some(StarterPreset::Crimson),
                "cobalt" => Some(StarterPreset::Cobalt),
                other => {
                    return reply(Err(Error::Message(format!(
                        "Unknown preset \"{other}\". Choose from: amber, emerald, crimson, cobalt."
                    ))));
                }
            },
        };
        reply(variants::init(
            &InitVariantsArgs {
                out: request.out,
                extension_id: request.extension_id,
                components: parsed_components,
                preset,
                yes: true,
                force: request.force,
                dry_run: !request.write,
                no_check: false,
                project: request.project,
            },
            out(),
        ))
    }

    #[tool(description = "Check a project: record, tokens, theme, generated files.")]
    fn doctor(&self, Parameters(request): Parameters<ProjectRequest>) -> CallToolResult {
        reply(inspect::doctor(
            &DoctorArgs {
                project: request.project,
            },
            out(),
        ))
    }

    #[tool(description = "Scaffold a project. Dry run unless `write` is true.")]
    fn create(&self, Parameters(request): Parameters<CreateRequest>) -> CallToolResult {
        reply(commands::create(
            &CreateArgs {
                wrap: request.wrap,
                directory: request.directory,
                name: Some(request.name),
                title: request.title,
                targets: Some(request.targets),
                theme: request.theme,
                theme_file: request.theme_file,
                variants_file: request.variants_file,
                yes: true,
                dry_run: !request.write,
                force: request.force,
            },
            out(),
        ))
    }

    #[tool(description = "Add client stacks to a project. Dry run unless `write` is true.")]
    fn add(&self, Parameters(request): Parameters<AddRequest>) -> CallToolResult {
        reply(commands::add(
            &AddArgs {
                wrap: request.wrap,
                targets: request.targets,
                project: request.project,
                dry_run: !request.write,
            },
            out(),
        ))
    }

    #[tool(
        description = "Bring a project to this version of xds, keeping the files it changed. Dry \
                       run unless `write` is true."
    )]
    fn upgrade(&self, Parameters(request): Parameters<UpgradeRequest>) -> CallToolResult {
        reply(upgrade::upgrade(
            &UpgradeArgs {
                project: request.project,
                from: request.from,
                dry_run: !request.write,
            },
            out(),
        ))
    }

    #[tool(
        description = "Take client stacks out of a project, keeping files it changed. Dry run \
                       unless `write` is true."
    )]
    fn remove(&self, Parameters(request): Parameters<RemoveRequest>) -> CallToolResult {
        reply(commands::remove(
            &RemoveArgs {
                targets: request.targets,
                project: request.project,
                dry_run: !request.write,
            },
            out(),
        ))
    }

    #[tool(
        description = "Copy components from an xds library (react, solid, vue, svelte, \
                       react-native, swift, flutter, compose or gpui) into the app as its own \
                       sources. Dry run unless `write` is true."
    )]
    fn eject(&self, Parameters(request): Parameters<EjectRequest>) -> CallToolResult {
        reply(eject::run(
            &eject::Args {
                command: None,
                components: request.components,
                all: request.all,
                list: false,
                project: request.project,
                dir: request.dir,
                prefix: request.prefix,
                package: request.package,
                force: request.force,
                dry_run: !request.write,
                library: request.library,
            },
            out(),
        ))
    }

    #[tool(description = "What was ejected into an app, and which copies the app changed.")]
    fn ejected(&self, Parameters(request): Parameters<ProjectRequest>) -> CallToolResult {
        reply(eject::run(
            &eject::Args {
                list: true,
                project: request.project,
                ..eject::Args::default()
            },
            out(),
        ))
    }

    #[tool(
        description = "Show what `xds eject upgrade` would change in an app's ejected copies, \
                       file by file."
    )]
    fn eject_diff(&self, Parameters(request): Parameters<EjectDiffRequest>) -> CallToolResult {
        reply(eject::diff(
            &eject::DiffArgs {
                project: request.project,
                name_only: request.name_only,
            },
            out(),
        ))
    }

    #[tool(
        description = "Bring ejected copies up to the installed library (or CLI) version: \
                       unchanged files update automatically and modified files get `.xds-new` \
                       beside them. Dry run unless `write` is true."
    )]
    fn eject_upgrade(
        &self,
        Parameters(request): Parameters<EjectUpgradeRequest>,
    ) -> CallToolResult {
        reply(eject::upgrade(
            &eject::UpgradeArgs {
                project: request.project,
                dry_run: !request.write,
                force: request.force,
            },
            out(),
        ))
    }

    #[tool(description = "Apply a color theme to a project. Dry run unless `write` is true.")]
    fn theme(&self, Parameters(request): Parameters<ThemeRequest>) -> CallToolResult {
        reply(commands::theme(
            &ThemeArgs {
                name: Some(request.name),
                project: request.project,
                dry_run: !request.write,
            },
            out(),
        ))
    }

    #[tool(
        description = "Check whether a newer version of the xds CLI and MCP server is available, \
                       and update it when `write` is true. Restart the MCP server after updating \
                       so the new binary takes effect."
    )]
    fn self_update(&self, Parameters(request): Parameters<SelfUpdateRequest>) -> CallToolResult {
        let result = self_update::run(
            &self_update::Args {
                version: request.version,
                check: !request.write,
                dry_run: !request.write,
            },
            out(),
        )
        .map(|mut value| {
            if value["updated"] == serde_json::json!(true) {
                value["restartRequired"] = serde_json::json!(true);
                value["note"] = serde_json::json!(
                    "Restart the MCP client or server process to load the updated xds binary."
                );
            }
            value
        });
        reply(result)
    }
}

#[tool_handler(router = self.tool_router)]
#[expect(
    clippy::unused_async_trait_impl,
    reason = "the handler macro writes the async methods, and they await nothing"
)]
impl ServerHandler for Server {
    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(ServerCapabilities::builder().enable_tools().build())
            .with_server_info(Implementation::new("xds", env!("CARGO_PKG_VERSION")))
            .with_instructions(
                "One design system across different stacks (React, Solid, Vue, Svelte, GPUI, \
                 React Native, Compose Multiplatform, Flutter, and SwiftUI). Inspects tokens, \
                 components, themes, contrast, custom visual variants, and A2UI catalogs; \
                 validates and exports custom themes or project visual variants, or ejects web \
                 components for apps using published libraries; and scaffolds or updates template \
                 repositories. Tools read the project in the working directory, or the template \
                 built into xds. Tools that write are dry runs unless `write` is true.",
            )
    }
}

/// Serves until the client closes stdin.
pub fn serve() -> crate::error::Result<Value> {
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()?;
    runtime
        .block_on(async {
            let server = Server {
                tool_router: Server::tool_router(),
            };
            let service = server
                .serve(rmcp::transport::stdio())
                .await
                .map_err(|error| error.to_string())?;
            service.waiting().await.map_err(|error| error.to_string())?;
            Ok::<(), String>(())
        })
        .map_err(Error::Message)?;
    Ok(Value::Null)
}
