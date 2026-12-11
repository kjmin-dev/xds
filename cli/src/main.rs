//! `xds` scaffolds a project from the cross-platform design system template: pick the client
//! stacks, a name and a color theme, and get a repository that holds only those.

mod a2ui;
mod a2ui_validate;
mod check_theme;
mod commands;
mod eject;
mod eject_native;
mod error;
mod inspect;
mod json;
mod manifest;
mod markers;
mod mcp;
mod output;
mod preview;
mod prompt;
mod rename;
mod render;
mod self_update;
mod style;
mod template;
mod theme;
mod upgrade;
mod variants;

#[cfg(test)]
mod tests;

use std::process::ExitCode;

use clap::{ColorChoice, CommandFactory as _, FromArgMatches as _, Parser, Subcommand};

use crate::commands::{AddArgs, CreateArgs, ThemeArgs};
use crate::error::Error;
use crate::inspect::{ComponentsArgs, ContrastArgs, DoctorArgs, TokensArgs};
use crate::output::{Out, exit};
use crate::style::Style;

#[derive(Debug, Parser)]
#[command(
    name = "xds",
    version,
    about = "Scaffolds a project from the cross-platform design system template.",
    after_help = "Docs: https://github.com/kjmin-dev/xds/blob/main/docs/cli.md",
    propagate_version = true
)]
struct Cli {
    /// Print without colors (also: the `NO_COLOR` environment variable)
    #[arg(long, global = true)]
    no_color: bool,
    /// Print the result as JSON on stdout, and errors as JSON on stderr. Never asks anything
    #[arg(long, global = true)]
    json: bool,
    #[command(subcommand)]
    command: Command,
}

#[derive(Debug, Subcommand)]
enum Command {
    /// List the client stacks and the color themes
    List,
    /// Show a color preview of every theme, or of one
    Themes {
        /// The theme to show
        name: Option<String>,
    },
    /// Create a project. On a terminal, anything not given as a flag is asked
    Create(CreateArgs),
    /// Add client stacks to a project created earlier
    Add(AddArgs),
    /// Take client stacks out of a project
    Remove(commands::RemoveArgs),
    /// Bring a project to this version of xds: the files it left as xds wrote them take the new
    /// ones, and a file it changed gets the new one beside it
    Upgrade(upgrade::UpgradeArgs),
    /// Show what `xds upgrade` would change in a project, file by file
    Diff(upgrade::DiffArgs),
    /// Apply a color theme to a project
    Theme(ThemeArgs),
    /// Show the design tokens with their values in each mode
    Tokens(TokensArgs),
    /// List the components, or describe one: its options and where it is on each client
    Components(ComponentsArgs),
    /// Measure the WCAG contrast between two colors or color tokens
    Contrast(ContrastArgs),
    /// Check a theme file against the token contract and every contrast requirement
    CheckTheme(check_theme::Args),
    /// Check a theme file, then write it for a client: a stylesheet for the web, or a theme value for Compose, React Native, GPUI or Flutter
    ExportTheme(check_theme::ExportArgs),
    /// Check a visual variant manifest against the token contract and WCAG contrast requirements
    CheckVariants(variants::CheckArgs),
    /// Scaffold a contrast-verified visual variant manifest (`design/variants.json` or `xds.variants.json`)
    InitVariants(variants::InitArgs),
    /// Check a visual variant manifest, then write typed variant definitions for a client or an extended A2UI catalog
    ExportVariants(variants::ExportArgs),
    /// Check a project: its record, its tokens, and whether the generated files are current
    Doctor(DoctorArgs),
    /// Copy components from an installed xds library (react, solid, vue, svelte, react-native,
    /// swift, flutter, compose or gpui) into the app as its own sources, or diff/upgrade ejected
    /// copies
    Eject(eject::Args),
    /// The A2UI catalogs that describe the components to an agent
    #[command(subcommand)]
    A2ui(a2ui::Command),
    /// Check for a newer release of the xds CLI and MCP server, and update it
    #[command(disable_version_flag = true)]
    SelfUpdate(self_update::Args),
    /// Serve the commands to an agent as a Model Context Protocol server on stdin and stdout
    Mcp,
}

fn main() -> ExitCode {
    prompt::install_panic_hook();

    // Looked for by hand as well, so that help and usage errors, which clap prints while it
    // parses, already follow the flag.
    let no_color = std::env::args_os().any(|argument| argument == "--no-color");
    let style = Style::detect(no_color);
    let command = Cli::command().color(if style.color {
        ColorChoice::Auto
    } else {
        ColorChoice::Never
    });
    // The same for `--json`: a usage error is then reported as JSON too.
    let json = std::env::args_os().any(|argument| argument == "--json");
    let matches = match command.try_get_matches() {
        Ok(matches) => matches,
        Err(error) if json && error.use_stderr() => {
            let message = error.render().to_string();
            eprintln!("{}", output::error_json("usage", message.trim()));
            return ExitCode::from(exit::USAGE);
        }
        Err(error) => error.exit(),
    };
    let cli = match Cli::from_arg_matches(&matches) {
        Ok(cli) => cli,
        Err(error) => error.exit(),
    };
    let out = Out::new(style, cli.json);

    let result = match &cli.command {
        Command::List => commands::list(out),
        Command::Themes { name } => commands::themes(name.as_deref(), out),
        Command::Create(args) => commands::create(args, out),
        Command::Add(args) => commands::add(args, out),
        Command::Remove(args) => commands::remove(args, out),
        Command::Theme(args) => commands::theme(args, out),
        Command::Tokens(args) => inspect::tokens(args, out),
        Command::Components(args) => inspect::components(args, out),
        Command::Contrast(args) => inspect::contrast(args, out),
        Command::CheckTheme(args) => check_theme::run(args, out),
        Command::ExportTheme(args) => check_theme::export(args, out),
        Command::CheckVariants(args) => variants::check(args, out),
        Command::InitVariants(args) => variants::init(args, out),
        Command::ExportVariants(args) => variants::export(args, out),
        Command::Doctor(args) => inspect::doctor(args, out),
        Command::Upgrade(args) => upgrade::upgrade(args, out),
        Command::Diff(args) => upgrade::diff(args, out),
        Command::Eject(args) => eject::run(args, out),
        Command::A2ui(command) => a2ui::run(command, out),
        Command::SelfUpdate(args) => self_update::run(args, out),
        // The protocol owns stdout until the client hangs up; there is no result to print.
        Command::Mcp => {
            return match mcp::serve() {
                Ok(_) => ExitCode::from(exit::OK),
                Err(error) => {
                    eprintln!("{} {error}", style.red("error:"));
                    ExitCode::from(exit::FAILURE)
                }
            };
        }
    };
    match result {
        Ok(value) => {
            if out.json {
                output::print_json(&value);
            }
            ExitCode::from(exit::OK)
        }
        // The command has said what it found; with --json that is the result.
        Err(Error::Failed(value)) => {
            if out.json {
                output::print_json(&value);
            }
            ExitCode::from(exit::FAILURE)
        }
        Err(error) if out.json => {
            eprintln!(
                "{}",
                output::error_json(output::error_kind(&error), &error.to_string())
            );
            ExitCode::from(match error {
                Error::Cancelled => exit::CANCELLED,
                _ => exit::FAILURE,
            })
        }
        Err(Error::Cancelled) => {
            eprintln!("Cancelled. Nothing was written.");
            ExitCode::from(exit::CANCELLED)
        }
        Err(error) => {
            eprintln!("{} {error}", style.red("error:"));
            ExitCode::from(exit::FAILURE)
        }
    }
}
