//! The subcommands.

use std::collections::BTreeMap;
use std::fs;
use std::io::{IsTerminal as _, stdout};
use std::path::{Path, PathBuf};

use serde_json::{Value, json};

use crate::check_theme::{self, ThemeFile};
use crate::error::{Context as _, Error, Result};
use crate::manifest::{self as target_manifest, Input, Manifest, Target, manifest};
use crate::output::Out;
use crate::preview::{Layout, Preview};
use crate::prompt::{self, Choice};
use crate::rename::{self, Names};
use crate::render::{self, BUILD_CONFIG, RECORD, Record};
use crate::style::Style;
use crate::template::{File, template};
use crate::theme::{self, PALETTE_PATH, Regenerated, Source, THEMES_DIR, Theme};
use crate::variants::{self, VARIANTS_PATH};
use crate::{json, say};

/// The suffix of a file written next to one that `add` did not dare to replace.
pub const MERGE_SUFFIX: &str = ".xds-new";

#[derive(Debug, Default, clap::Args)]
pub struct CreateArgs {
    /// Where to create the project
    pub directory: PathBuf,
    /// Project name: lowercase letters and digits, starting with a letter. It replaces `acme`
    #[arg(long)]
    pub name: Option<String>,
    /// Display name. It replaces `Acme` [default: the name, capitalized]
    #[arg(long)]
    pub title: Option<String>,
    /// Client stacks to include, comma separated, or `all` (see `xds list`, which marks the
    /// default ones)
    #[arg(long, value_delimiter = ',', value_name = "TARGETS")]
    pub targets: Option<Vec<String>>,
    /// Web target to run inside each new desktop shell (also includes that web target)
    #[arg(long, value_name = "WEB_TARGET")]
    pub wrap: Option<String>,
    /// Color theme (see `xds themes`)
    #[arg(long)]
    pub theme: Option<String>,
    /// A theme file, as `xds check-theme` takes it: a preset with overrides, a full theme, or an
    /// accent and neutral palette file. The project starts with it, and nothing is written unless
    /// it passes the checks
    #[arg(long, value_name = "FILE", conflicts_with = "theme")]
    pub theme_file: Option<PathBuf>,
    /// A visual variant manifest file (`design/variants.json`), as `xds check-variants` takes it.
    /// Checked against the project's theme before anything is written
    #[arg(long, value_name = "FILE")]
    pub variants_file: Option<PathBuf>,
    /// Ask nothing: the name comes from the directory, and the targets and the theme are the
    /// default ones, unless a flag says otherwise
    #[arg(long, short)]
    pub yes: bool,
    /// Print what would be written and write nothing
    #[arg(long)]
    pub dry_run: bool,
    /// Write into a directory that is not empty
    #[arg(long)]
    pub force: bool,
}

#[derive(Debug, Default, clap::Args)]
pub struct AddArgs {
    /// Client stacks to add (see `xds list`)
    #[arg(required = true, value_name = "TARGET")]
    pub targets: Vec<String>,
    /// Web target to run inside each new desktop shell (also includes that web target)
    #[arg(long, value_name = "WEB_TARGET")]
    pub wrap: Option<String>,
    /// The project to add them to [default: the current directory]
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
    /// Print what would change and write nothing
    #[arg(long)]
    pub dry_run: bool,
}

#[derive(Debug, clap::Args)]
pub struct RemoveArgs {
    /// Client stacks to remove (see the project's .xds.json)
    #[arg(required = true, value_name = "TARGET")]
    pub targets: Vec<String>,
    /// The project to remove them from [default: the current directory]
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
    /// Print what would change and write nothing
    #[arg(long)]
    pub dry_run: bool,
}

#[derive(Debug, Default, clap::Args)]
pub struct ThemeArgs {
    /// The theme to apply. Without it, pick one from a list with a live preview
    pub name: Option<String>,
    /// The project to change [default: the current directory]
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
    /// Say whether the theme would change anything and write nothing
    #[arg(long)]
    pub dry_run: bool,
}

fn find_theme<'a>(themes: &'a [Theme], name: &str) -> Result<&'a Theme> {
    themes
        .iter()
        .find(|theme| theme.name == name)
        .ok_or_else(|| {
            let names: Vec<&str> = themes.iter().map(|theme| theme.name.as_str()).collect();
            Error::Message(format!(
                "There is no theme \"{name}\". Themes: {}",
                names.join(", ")
            ))
        })
}

// ---------------------------------------------------------------- list, themes

pub fn list(out: Out) -> Result<Value> {
    let style = out.style;
    let manifest = manifest();
    let source = Source::Embedded(template());

    say!(out, "{}", style.bold("Targets"));
    let rows: Vec<(&Target, String)> = manifest
        .targets
        .iter()
        .map(|target| (target, target.label()))
        .collect();
    let id_width = rows.iter().map(|row| row.0.id.len()).max().unwrap_or(0);
    let platform_width = rows.iter().map(|row| row.1.len()).max().unwrap_or(0);
    for (target, platforms) in rows {
        let default = if target.default { " (default)" } else { "" };
        say!(
            out,
            "  {}  {platforms:<platform_width$}  {}{default}",
            style.cyan(&format!("{:<id_width$}", target.id)),
            style.dim(&target.stack)
        );
    }

    say!(out, "\n{}", style.bold("Themes"));
    let themes = source.themes()?;
    let name_width = themes
        .iter()
        .map(|theme| theme.name.len())
        .max()
        .unwrap_or(0);
    for theme in &themes {
        // The accent the theme is named after, as a swatch: the step buttons are filled with.
        let swatch = theme
            .ramp("accent")
            .get(6)
            .map_or_default(|color| style.swatch(*color));
        let gap = if swatch.is_empty() { "" } else { " " };
        let default = if theme.name == manifest.default_theme {
            " (default)"
        } else {
            ""
        };
        say!(
            out,
            "  {swatch}{gap}{}  {}{default}",
            style.cyan(&format!("{:<name_width$}", theme.name)),
            style.dim(&theme.description)
        );
    }
    Ok(json!({
        "targets": manifest.targets.iter().map(target_json).collect::<Vec<_>>(),
        "themes": themes
            .iter()
            .map(|theme| theme_json(theme, &manifest.default_theme))
            .collect::<Vec<_>>(),
    }))
}

/// A target's input as `template.json` has it: a name, or the names of a client designed for
/// several, so what read a name before this still reads one.
fn input_json(inputs: &[Input]) -> Value {
    match inputs {
        [input] => json!(input.name()),
        inputs => json!(inputs.iter().map(|input| input.name()).collect::<Vec<_>>()),
    }
}

fn target_json(target: &Target) -> Value {
    json!({
        "id": target.id,
        "title": target.title,
        "stack": target.stack,
        "wraps": target.wraps,
        "package": target.package,
        "platforms": target.platforms,
        "input": input_json(&target.input),
        "default": target.default,
        "paths": target.paths,
        "run": target
            .run
            .iter()
            .map(|run| json!({ "command": run.command, "description": run.description }))
            .collect::<Vec<_>>(),
    })
}

fn theme_json(theme: &Theme, default: &str) -> Value {
    let ramp = |name: &str| -> Value {
        theme
            .steps(name)
            .into_iter()
            .map(|(step, color)| (step.to_string(), Value::String(color.hex())))
            .collect::<serde_json::Map<_, _>>()
            .into()
    };
    json!({
        "name": theme.name,
        "description": theme.description,
        "default": theme.name == default,
        "accent": ramp("accent"),
        "neutral": ramp("neutral"),
    })
}

pub fn themes(name: Option<&str>, out: Out) -> Result<Value> {
    let style = out.style;
    let source = Source::Embedded(template());
    let all = source.themes()?;
    let shown: Vec<&Theme> = match name {
        Some(name) => vec![find_theme(&all, name)?],
        None => all.iter().collect(),
    };
    // Piped output has no width; 80 columns is what the side-by-side preview is made for.
    let columns = if stdout().is_terminal() {
        prompt::terminal_size().0
    } else {
        80
    };
    let layout = Layout::fit(columns, None).unwrap_or(Layout::Compact);
    let result = json!({
        "themes": shown
            .iter()
            .map(|theme| theme_json(theme, &manifest().default_theme))
            .collect::<Vec<_>>(),
    });
    if out.json {
        return Ok(result);
    }
    for theme in shown {
        let default = if theme.name == manifest().default_theme {
            " (default)"
        } else {
            ""
        };
        say!(
            out,
            "{}{default}  {}",
            style.bold(&theme.name),
            style.dim(&theme.description)
        );
        for line in Preview::new(&source, theme)?.lines(layout, style) {
            say!(out, "{line}");
        }
        say!(out);
    }
    Ok(result)
}

/// The interactive theme list. The preview below it is redrawn for the theme under the cursor.
fn pick_theme<'a>(
    style: Style,
    source: &Source<'_>,
    themes: &'a [Theme],
    initial: &str,
) -> Result<&'a Theme> {
    let previews: Vec<Preview> = themes
        .iter()
        .map(|theme| Preview::new(source, theme))
        .collect::<Result<_>>()?;
    let choices: Vec<Choice> = themes
        .iter()
        .map(|theme| Choice {
            name: theme.name.clone(),
            description: theme.description.clone(),
        })
        .collect();
    let initial = themes
        .iter()
        .position(|theme| theme.name == initial)
        .unwrap_or(0);
    let index = prompt::select(style, "Theme", &choices, initial, |index, columns, rows| {
        if !style.color {
            // The hex listing has one size; the prompt leaves it out when it does not fit.
            return previews[index].lines(Layout::SideBySide, style);
        }
        Layout::fit(columns, Some(rows))
            .map_or_default(|layout| previews[index].lines(layout, style))
    })?;
    Ok(&themes[index])
}

// ---------------------------------------------------------------- create

pub fn create(args: &CreateArgs, out: Out) -> Result<Value> {
    let style = out.style;
    let manifest = manifest();
    let template = template();
    let source = Source::Embedded(template);
    let themes = source.themes()?;
    let directory = args.directory.as_path();

    // Everything that can be wrong with the flags is reported before the first question.
    check_destination(directory, args.force)?;
    if let Some(name) = &args.name {
        rename::validate_name(name)?;
    }
    if let Some(title) = &args.title {
        rename::validate_title(title)?;
    }
    if let Some(web) = &args.wrap
        && manifest
            .target(web)
            .is_none_or(|target| target.package.is_none())
    {
        return Err(Error::Message(format!(
            "--wrap needs a web target, but {web} is not one"
        )));
    }
    let prepare = |targets| {
        let targets = include_wrapped(manifest, targets, args.wrap.as_deref())?;
        target_manifest::shell_wraps(&targets, &BTreeMap::new(), args.wrap.as_deref())?;
        Ok(targets)
    };
    let flag_targets = args
        .targets
        .as_ref()
        .map(|ids| select_targets(manifest, ids).and_then(prepare))
        .transpose()?;
    // Clap keeps the two apart on the command line; this keeps them apart for the MCP server.
    if args.theme.is_some() && args.theme_file.is_some() {
        return Err(Error::Message(
            "Pass --theme or --theme-file, not both: a theme file names its preset.".to_owned(),
        ));
    }
    let mut flag_theme = args
        .theme
        .as_ref()
        .map(|name| find_theme(&themes, name).cloned())
        .transpose()?;
    // A theme file is checked here, so that one that fails asks nothing and writes nothing.
    let mut theme_tokens = Vec::new();
    let mut own_theme = None;
    if let Some(file) = &args.theme_file {
        match check_theme::read_theme_file(file, &manifest.default_theme)? {
            ThemeFile::Preset(name) => {
                flag_theme = Some(find_theme(&themes, &name)?.clone());
            }
            ThemeFile::Palette(theme) => {
                if themes.iter().any(|preset| preset.name == theme.name) {
                    return Err(Error::Message(format!(
                        "{} would become the project's theme \"{}\", which is the name of a \
                         preset. Rename the file.",
                        file.display(),
                        theme.name
                    )));
                }
                let text = fs::read_to_string(file).context(file.display())?;
                let content: Value = serde_json::from_str(&text).context(file.display())?;
                own_theme = Some((
                    format!("{THEMES_DIR}/{}.json", theme.name),
                    json::stringify(&content),
                ));
                flag_theme = Some(theme);
            }
        }
        theme_tokens = check_theme::apply_theme_file(file, out)?;
    }

    // A program reading JSON cannot answer a question either.
    let interactive = !args.yes && !out.json && prompt::is_interactive();
    if !interactive && !args.yes {
        let missing: Vec<&str> = [
            ("--name", args.name.is_none()),
            ("--targets", args.targets.is_none()),
        ]
        .into_iter()
        .filter_map(|(flag, missing)| missing.then_some(flag))
        .collect();
        if !missing.is_empty() {
            let defaults: Vec<&str> = manifest
                .default_targets()
                .iter()
                .map(|target| target.id.as_str())
                .collect();
            return Err(Error::Message(format!(
                "This is not a terminal, so there is nobody to ask. Pass {}, or --yes to take the \
                 defaults (the name of the directory, the {} target{}, the {} theme).",
                missing.join(" and "),
                defaults.join(" and "),
                if defaults.len() == 1 { "" } else { "s" },
                manifest.default_theme
            )));
        }
    }

    let name = match &args.name {
        Some(name) => name.clone(),
        None if args.yes => rename::name_from_directory(directory).ok_or_else(|| {
            Error::Message(format!(
                "\"{}\" cannot be turned into a project name. Pass --name.",
                directory.display()
            ))
        })?,
        None => prompt::text(
            style,
            "Project name",
            "lowercase letters and digits, starting with a letter",
            &rename::name_from_directory(directory).unwrap_or_default(),
            |name| {
                rename::name_problem(name)
                    .map_or(Ok(()), |problem| Err(format!("The name {problem}.")))
            },
        )?,
    };
    let names = Names::new(&name, args.title.as_deref())?;

    let targets: Vec<&Target> = match flag_targets {
        Some(targets) => targets,
        None if args.yes => prepare(manifest.default_targets())?,
        None => {
            let choices: Vec<Choice> = manifest
                .targets
                .iter()
                .map(|target| Choice {
                    name: target.id.clone(),
                    description: format!("{} - {}", target.label(), target.stack),
                })
                .collect();
            // Ticked to start with, so that Enter gives the project --yes gives.
            let mut defaults: Vec<usize> = manifest
                .targets
                .iter()
                .enumerate()
                .filter_map(|(index, target)| target.default.then_some(index))
                .collect();
            loop {
                let picked = prompt::multi_select(style, "Targets", &choices, &defaults)?;
                let selected = picked
                    .iter()
                    .map(|&index| &manifest.targets[index])
                    .collect();
                match prepare(selected) {
                    Ok(targets) => break targets,
                    Err(error) => {
                        say!(out, "{}", style.yellow(&error.to_string()));
                        defaults = picked;
                    }
                }
            }
        }
    };

    let picked =
        if interactive && args.wrap.is_none() && targets.iter().any(|t| !t.wraps.is_empty()) {
            let choices: Vec<_> = targets
                .iter()
                .filter(|t| t.package.is_some())
                .map(|t| Choice {
                    name: t.id.clone(),
                    description: t.stack.clone(),
                })
                .collect();
            if choices.len() > 1 {
                Some(
                    choices[prompt::select(
                        style,
                        "Web app for the desktop shells",
                        &choices,
                        0,
                        |_, _, _| vec![],
                    )?]
                    .name
                    .clone(),
                )
            } else {
                None
            }
        } else {
            None
        };
    let wraps = target_manifest::shell_wraps(
        &targets,
        &BTreeMap::new(),
        args.wrap.as_deref().or(picked.as_deref()),
    )?;

    let theme = match flag_theme {
        Some(theme) => theme,
        None if interactive => {
            pick_theme(style, &source, &themes, &manifest.default_theme)?.clone()
        }
        None => find_theme(&themes, &manifest.default_theme)?.clone(),
    };

    // Validate the variant manifest against the chosen theme before writing any files.
    let variants_json = if let Some(file) = &args.variants_file {
        Some(variants::validate_for_create(
            file,
            args.theme_file.as_deref(),
            args.theme_file.is_none().then_some(theme.name.as_str()),
            out,
        )?)
    } else {
        None
    };

    let mut files = render::with_wraps(template, manifest, &targets, &names, &wraps)?;
    // The template's palette holds the default theme, and so do its generated files. Any other
    // theme goes into the palette here and into the generated files once they are on disk.
    let palette = files
        .get_mut(PALETTE_PATH)
        .ok_or_else(|| Error::Message(format!("the template has no {PALETTE_PATH}")))?;
    let palette_text = String::from_utf8(palette.contents.clone()).context(PALETTE_PATH)?;
    let themed = !theme::is_applied(&palette_text, &theme);
    if themed {
        palette.contents = theme::apply(&palette_text, &theme)?.into_bytes();
    }
    // `xds theme` finds a palette file's theme among the project's own, as it does a preset.
    if let Some((path, text)) = &own_theme {
        files.insert(
            path.clone(),
            File {
                contents: text.clone().into_bytes(),
                executable: false,
            },
        );
    }
    for (path, contents) in &theme_tokens {
        let file = files
            .get_mut(path)
            .ok_or_else(|| Error::Message(format!("the template has no {path}")))?;
        file.contents.clone_from(contents);
    }
    if let Some(text) = &variants_json {
        files.insert(
            VARIANTS_PATH.to_owned(),
            File {
                contents: text.clone().into_bytes(),
                executable: false,
            },
        );
    }
    // The theme file's tokens are in the token sources, and the generated files follow them.
    let regenerate = themed || !theme_tokens.is_empty();
    let theme_file = args
        .theme_file
        .as_ref()
        .map(|file| file.display().to_string());
    let variants_file = args
        .variants_file
        .as_ref()
        .map(|file| file.display().to_string());
    let changed: Vec<&str> = theme_tokens.iter().map(|(path, _)| path.as_str()).collect();
    files.insert(
        RECORD.to_owned(),
        Record {
            wraps: wraps.clone(),
            ..Record::new(&names, &targets, &theme.name)
        }
        .to_file(),
    );

    let ids: Vec<&str> = targets.iter().map(|target| target.id.as_str()).collect();
    let result = |regenerated: &str| {
        let mut object = json!({
            "dryRun": args.dry_run,
            "directory": directory.display().to_string(),
            "name": names.name,
            "title": names.title,
            "targets": ids,
            "theme": theme.name,
            "themeFile": theme_file,
            "themeTokens": changed,
            "wraps": wraps,
            "files": files.keys().collect::<Vec<_>>(),
            "tokens": regenerated,
            "nextSteps": next_steps(&targets),
        });
        if let Some(file) = &variants_file {
            object["variantsFile"] = json!(file);
        }
        object
    };
    let details = |verb: &str| {
        say!(
            out,
            "{verb} {} in {}",
            style.bold(&names.title),
            directory.display()
        );
        say!(out, "  name     {}", names.name);
        say!(out, "  targets  {}", ids.join(", "));
        for (shell, web) in &wraps {
            say!(out, "  wraps    {shell} → {web}");
        }
        match &theme_file {
            Some(file) => say!(out, "  theme    {}, with {file}", theme.name),
            None => say!(out, "  theme    {}", theme.name),
        }
        if let Some(file) = &variants_file {
            say!(out, "  variants {file}");
        }
        say!(out, "  files    {}", files.len());
    };

    if args.dry_run {
        details("Would create");
        say!(out);
        for path in files.keys() {
            say!(out, "  {path}");
        }
        if regenerate {
            say!(
                out,
                "\nThe generated token files would then be rewritten for the {} theme.",
                theme.name
            );
        }
        say!(out, "\n{}", style.dim("Dry run: nothing was written."));
        return Ok(result(if regenerate {
            "would-regenerate"
        } else {
            "current"
        }));
    }

    render::write(directory, &files)?;
    details("Created");
    let mut tokens = "current";
    if regenerate {
        say!(out);
        match theme::regenerate(directory) {
            Regenerated::Done => {
                tokens = "regenerated";
                say!(
                    out,
                    "Regenerated the token files for the {} theme.",
                    theme.name
                );
            }
            Regenerated::Skipped(reason) => {
                tokens = "stale";
                print_stale(out, &theme.name, &reason);
            }
            Regenerated::Failed(output) => {
                return Err(Error::Message(format!(
                    "The project was written, but the generator refused the {} theme, so the \
                     generated token files still hold the {} theme:\n{output}",
                    theme.name, manifest.default_theme
                )));
            }
        }
    }
    print_next_steps(out, Some(directory), &targets);
    Ok(result(tokens))
}

fn include_wrapped<'a>(
    manifest: &'a Manifest,
    targets: Vec<&'a Target>,
    requested: Option<&str>,
) -> Result<Vec<&'a Target>> {
    let Some(web) = requested else {
        return Ok(targets);
    };
    if !targets
        .iter()
        .any(|shell| shell.wraps.iter().any(|id| id == web))
    {
        return Err(Error::Message(format!(
            "--wrap {web} requires a desktop shell that supports that web target"
        )));
    }
    let mut ids: Vec<_> = targets.iter().map(|target| target.id.clone()).collect();
    ids.push(web.to_owned());
    manifest.select(&ids)
}

fn select_targets<'a>(manifest: &'a Manifest, ids: &[String]) -> Result<Vec<&'a Target>> {
    let targets = manifest.select(ids)?;
    if targets.is_empty() {
        return Err(Error::Message(format!(
            "A project needs at least one target. Targets: {}",
            manifest.target_ids().join(", ")
        )));
    }
    Ok(targets)
}

fn check_destination(directory: &Path, force: bool) -> Result<()> {
    if directory.is_file() {
        return Err(Error::Message(format!(
            "{} is a file.",
            directory.display()
        )));
    }
    let occupied = fs::read_dir(directory).is_ok_and(|mut entries| entries.next().is_some());
    if occupied && !force {
        return Err(Error::Message(format!(
            "{} is not empty. Pass --force to write into it anyway; files with the same path \
             are overwritten.",
            directory.display()
        )));
    }
    Ok(())
}

fn print_stale(out: Out, theme: &str, reason: &str) {
    let style = out.style;
    say!(
        out,
        "{} The palette holds the {theme} theme, but the generated token files are stale: {reason}.",
        style.yellow("warning:")
    );
    say!(
        out,
        "         Run `mise run tokens` in the project to regenerate them."
    );
}

/// The commands to run in a new project, in order.
fn next_steps(targets: &[&Target]) -> Vec<String> {
    let mut steps = vec!["mise trust".to_owned(), "mise install".to_owned()];
    for formatter in targets.iter().filter_map(|target| target.format.as_deref()) {
        if !steps.iter().any(|step| step == formatter) {
            steps.push(formatter.to_owned());
        }
    }
    steps.push("mise run check".to_owned());
    steps
}

fn print_next_steps(out: Out, directory: Option<&Path>, targets: &[&Target]) {
    let style = out.style;
    say!(out, "\n{}", style.bold("Next steps"));
    if let Some(directory) = directory.filter(|directory| *directory != Path::new(".")) {
        say!(out, "  cd {}", directory.display());
    }
    // mise does not read a new mise.toml until it is trusted.
    say!(out, "  mise trust");
    say!(out, "  mise install");
    // The template is formatted for its placeholder name. Another name makes some lines too
    // long and moves some imports, which the formatters in `check` would report.
    let mut formatters: Vec<&str> = Vec::new();
    for formatter in targets.iter().filter_map(|target| target.format.as_deref()) {
        if !formatters.contains(&formatter) {
            formatters.push(formatter);
        }
    }
    for formatter in formatters {
        say!(
            out,
            "  {formatter}  {}",
            style.dim("once: the new name changes line lengths and import order")
        );
    }
    say!(out, "  mise run check");

    let commands: Vec<_> = targets.iter().flat_map(|target| &target.run).collect();
    if commands.is_empty() {
        return;
    }
    say!(out, "\n{}", style.bold("Run"));
    let width = commands
        .iter()
        .map(|run| run.command.len())
        .max()
        .unwrap_or(0);
    for run in commands {
        say!(
            out,
            "  {}  {}",
            style.cyan(&format!("{:<width$}", run.command)),
            style.dim(&run.description)
        );
    }
}

// ---------------------------------------------------------------- add

pub fn add(args: &AddArgs, out: Out) -> Result<Value> {
    let style = out.style;
    let manifest = manifest();
    let project = args.project.clone().unwrap_or_else(|| PathBuf::from("."));
    let record = Record::read(&project)?;
    let names = Names::new(&record.name, Some(&record.title))?;

    let current = manifest
        .select(&record.targets)
        .context(project.join(RECORD).display())?;
    let selected = include_wrapped(
        manifest,
        manifest.select(&args.targets)?,
        args.wrap.as_deref(),
    )?;
    let added: Vec<&Target> = selected
        .into_iter()
        .filter(|target| !record.targets.contains(&target.id))
        .collect();
    if args.wrap.is_some() && !added.iter().any(|target| !target.wraps.is_empty()) {
        return Err(Error::Message("--wrap applies to a new desktop shell. To change an existing shell, edit its web script and its .xds.json wraps entry.".to_owned()));
    }
    if added.is_empty() {
        say!(
            out,
            "{} already has {}.",
            names.title,
            args.targets.join(", ")
        );
        return Ok(json!({
            "dryRun": args.dry_run,
            "added": [],
            "targets": record.targets,
            "wraps": record.wraps,
            "newFiles": 0,
            "updated": [],
            "conflicts": [],
            "tokens": "current",
        }));
    }
    let mut ids = record.targets.clone();
    ids.extend(added.iter().map(|target| target.id.clone()));
    let wanted = manifest.select(&ids)?;

    // What the project was made of, and what it would be made of with the new targets. The
    // difference is what `add` has to bring in.
    let old_wraps = record.validated_wraps(manifest)?;
    let wraps = target_manifest::shell_wraps(&wanted, &old_wraps, args.wrap.as_deref())?;
    let before = render::with_wraps(template(), manifest, &current, &names, &old_wraps)?;
    let after = render::with_wraps(template(), manifest, &wanted, &names, &wraps)?;

    // A dry run goes through the same comparison and leaves the writing out.
    let write = |path: &str, file: &File| -> Result<()> {
        if args.dry_run {
            return Ok(());
        }
        render::write_file(&project, path, file)
    };
    let mut new_files = 0;
    let mut updated = Vec::new();
    let mut conflicts = Vec::new();
    for (path, file) in &after {
        let on_disk = fs::read(project.join(path)).ok();
        match (before.get(path), on_disk) {
            // Already what it should be.
            (_, Some(existing)) if existing == file.contents => {}
            // The new targets do not touch this file, so whatever the project did to it stays.
            (Some(old), _) if old == file => {}
            (_, None) => {
                write(path, file)?;
                new_files += 1;
            }
            // Untouched since `create`: safe to replace.
            (Some(old), Some(existing)) if existing == old.contents => {
                write(path, file)?;
                updated.push(path.as_str());
            }
            // The list of outputs can be merged without guessing.
            (_, Some(existing)) if path == BUILD_CONFIG => {
                if let Some(merged) = render::merge_build_config(&existing, &file.contents)? {
                    let merged = File {
                        contents: merged.into_bytes(),
                        executable: false,
                    };
                    write(path, &merged)?;
                    updated.push(path.as_str());
                }
            }
            // Changed in the project. Put the new version next to it for a merge by hand.
            (_, Some(_)) => {
                write(&format!("{path}{MERGE_SUFFIX}"), file)?;
                conflicts.push(path.as_str());
            }
        }
    }

    let new_record = Record {
        created_with: record.created_with.clone(),
        wraps,
        ..Record::new(&names, &wanted, &record.theme)
    };
    write(RECORD, &new_record.to_file())?;

    let added_ids: Vec<&str> = added.iter().map(|target| target.id.as_str()).collect();
    say!(
        out,
        "{} {} to {}",
        if args.dry_run { "Would add" } else { "Added" },
        style.bold(&added_ids.join(", ")),
        names.title
    );
    say!(out, "  {new_files} new files");
    if !updated.is_empty() {
        say!(out, "  updated: {}", updated.join(", "));
    }
    if !conflicts.is_empty() {
        say!(
            out,
            "\n{} These files were changed since the project was created, so they were left alone.",
            style.yellow("Needs a manual merge.")
        );
        say!(out, "The version with the new targets is next to each one:");
        for path in &conflicts {
            say!(out, "  {path}  ->  {path}{MERGE_SUFFIX}");
        }
        if record.xds != env!("CARGO_PKG_VERSION") {
            say!(out,
                "{}",
                style.dim(&format!(
                    "(The project record was written by xds {}, and this is {}: files may differ for that reason alone.)",
                    record.xds,
                    env!("CARGO_PKG_VERSION")
                ))
            );
        }
    }

    // New kinds of generated file come from the template, which holds the default theme and the
    // template's tokens. The project's tokens may differ, so they are generated again.
    let kinds_before = render::output_kinds(&before[BUILD_CONFIG].contents)?;
    let kinds_after = render::output_kinds(&after[BUILD_CONFIG].contents)?;
    let mut tokens = "current";
    if args.dry_run {
        say!(out, "\n{}", style.dim("Dry run: nothing was written."));
    } else if kinds_after.iter().any(|kind| !kinds_before.contains(kind)) {
        match theme::regenerate(&project) {
            Regenerated::Done => {
                tokens = "regenerated";
                say!(
                    out,
                    "\nRegenerated the token files from the project's tokens."
                );
            }
            Regenerated::Skipped(reason) => {
                tokens = "from-template";
                say!(
                    out,
                    "\n{} The new generated token files come from the template: {reason}.",
                    style.yellow("warning:")
                );
                say!(
                    out,
                    "         If the project's tokens or theme were changed, run `mise run tokens` to bring them in line."
                );
            }
            // As `create` and `theme` do: the generator ran and refused the project's tokens,
            // which a warning would leave for a later build to find.
            Regenerated::Failed(output) => {
                return Err(Error::Message(format!(
                    "The clients were added, but the generator refused the project's tokens, so \
                     the new generated token files come from the template. Fix the tokens and run \
                     `mise run tokens`:\n{output}"
                )));
            }
        }
    }

    if !args.dry_run {
        print_next_steps(out, None, &added);
    }
    Ok(json!({
        "dryRun": args.dry_run,
        "added": added_ids,
        "targets": new_record.targets,
        "wraps": new_record.wraps,
        "newFiles": new_files,
        "updated": updated,
        "conflicts": conflicts
            .iter()
            .map(|path| json!({ "path": path, "new": format!("{path}{MERGE_SUFFIX}") }))
            .collect::<Vec<_>>(),
        "tokens": tokens,
        "nextSteps": next_steps(&added),
    }))
}

// ---------------------------------------------------------------- remove

/// Takes client stacks out of a project: the inverse of `add`. A file only the removed targets
/// had goes when the project left it as `create` or `add` wrote it, and stays when the project
/// changed it, since it may hold the project's own work. A shared file the targets had lines in
/// is rewritten without them on the same terms as `add` rewrites one, and a generated token file
/// of theirs goes whatever it holds, since `mise run tokens` writes it.
pub fn remove(args: &RemoveArgs, out: Out) -> Result<Value> {
    let style = out.style;
    let manifest = manifest();
    let project = args.project.clone().unwrap_or_else(|| PathBuf::from("."));
    let record = Record::read(&project)?;
    let names = Names::new(&record.name, Some(&record.title))?;

    let current = manifest
        .select(&record.targets)
        .context(project.join(RECORD).display())?;
    let removed: Vec<&Target> = manifest.select(&args.targets)?;
    if let Some(missing) = removed
        .iter()
        .find(|target| !record.targets.contains(&target.id))
    {
        return Err(Error::Message(format!(
            "{} has no {}. Its targets: {}",
            names.title,
            missing.id,
            record.targets.join(", ")
        )));
    }
    let gone = |id: &str| removed.iter().any(|target| target.id == id);
    let remaining: Vec<String> = record
        .targets
        .iter()
        .filter(|id| !gone(id))
        .cloned()
        .collect();
    if remaining.is_empty() {
        return Err(Error::Message(
            "A project keeps at least one target: delete its directory to remove all of them."
                .to_owned(),
        ));
    }
    // A desktop shell runs the web app it wraps, so the app cannot go while the shell stays.
    let old_wraps = record.validated_wraps(manifest)?;
    for (shell, web) in &old_wraps {
        if gone(web) && !gone(shell) {
            return Err(Error::Message(format!(
                "{shell} runs {web}: remove {shell} as well, or add another web target and \
                 point {shell}'s web script at it first."
            )));
        }
    }
    let wanted = manifest.select(&remaining)?;
    let wraps: BTreeMap<String, String> = old_wraps
        .into_iter()
        .filter(|(shell, _)| !gone(shell))
        .collect();
    let before = render::with_wraps(
        template(),
        manifest,
        &current,
        &names,
        &record.validated_wraps(manifest)?,
    )?;
    let after = render::with_wraps(template(), manifest, &wanted, &names, &wraps)?;

    // The token files the generator writes for the removed targets alone.
    let outputs_before = render::outputs(&before[BUILD_CONFIG])?;
    let outputs_after = render::outputs(&after[BUILD_CONFIG])?;
    let generated: Vec<&str> = outputs_before
        .iter()
        .filter(|(kind, _)| !outputs_after.iter().any(|(other, _)| other == kind))
        .map(|(_, path)| path.as_str())
        .collect();

    let mut deleted = Vec::new();
    let mut kept = Vec::new();
    let mut updated = Vec::new();
    let mut conflicts = Vec::new();
    for (path, old) in &before {
        if after.contains_key(path) {
            continue;
        }
        let Ok(existing) = fs::read(project.join(path)) else {
            continue;
        };
        if existing == old.contents || generated.contains(&path.as_str()) {
            if !args.dry_run {
                let file = project.join(path);
                fs::remove_file(&file).context(file.display())?;
                remove_empty_parents(&project, &file);
            }
            deleted.push(path.as_str());
        } else {
            kept.push(path.as_str());
        }
    }
    for (path, file) in &after {
        let Some(old) = before.get(path) else {
            continue;
        };
        if old == file {
            continue;
        }
        let Ok(existing) = fs::read(project.join(path)) else {
            continue;
        };
        if existing == file.contents {
            continue;
        }
        if existing == old.contents {
            if !args.dry_run {
                render::write_file(&project, path, file)?;
            }
            updated.push(path.as_str());
        } else if path == BUILD_CONFIG {
            // The removed kinds come out of the project's own list; the rest stays as it is.
            if let Some(dropped) = render::drop_build_outputs(&existing, &file.contents)? {
                if !args.dry_run {
                    let dropped = File {
                        contents: dropped.into_bytes(),
                        executable: false,
                    };
                    render::write_file(&project, path, &dropped)?;
                }
                updated.push(path.as_str());
            }
        } else {
            if !args.dry_run {
                render::write_file(&project, &format!("{path}{MERGE_SUFFIX}"), file)?;
            }
            conflicts.push(path.as_str());
        }
    }

    let new_record = Record {
        created_with: record.created_with.clone(),
        wraps,
        ..Record::new(&names, &wanted, &record.theme)
    };
    if !args.dry_run {
        render::write_file(&project, RECORD, &new_record.to_file())?;
    }

    let removed_ids: Vec<&str> = removed.iter().map(|target| target.id.as_str()).collect();
    say!(
        out,
        "{} {} from {}",
        if args.dry_run {
            "Would remove"
        } else {
            "Removed"
        },
        style.bold(&removed_ids.join(", ")),
        names.title
    );
    say!(out, "  {} files deleted", deleted.len());
    if !updated.is_empty() {
        say!(out, "  updated: {}", updated.join(", "));
    }
    if !kept.is_empty() {
        say!(
            out,
            "\n{} These files belonged to the removed targets but were changed since they were \
             written, so they were left in place:",
            style.yellow("Left for you to delete.")
        );
        for path in &kept {
            say!(out, "  {path}");
        }
    }
    if !conflicts.is_empty() {
        say!(
            out,
            "\n{} These files were changed since the project was created, so they were left alone.",
            style.yellow("Needs a manual merge.")
        );
        say!(
            out,
            "The version without the removed targets is next to each one:"
        );
        for path in &conflicts {
            say!(out, "  {path}  ->  {path}{MERGE_SUFFIX}");
        }
    }
    if args.dry_run {
        say!(out, "\n{}", style.dim("Dry run: nothing was written."));
    } else {
        say!(
            out,
            "\nFiles xds did not write, such as node_modules and build output, stay where they \
             were. Run `mise install` and `pnpm install` to bring the lockfiles in line."
        );
    }
    Ok(json!({
        "dryRun": args.dry_run,
        "removed": removed_ids,
        "targets": new_record.targets,
        "wraps": new_record.wraps,
        "deleted": deleted,
        "kept": kept,
        "updated": updated,
        "conflicts": conflicts
            .iter()
            .map(|path| json!({ "path": path, "new": format!("{path}{MERGE_SUFFIX}") }))
            .collect::<Vec<_>>(),
    }))
}

/// Removes the directories between `file` and `root` that deleting it left empty.
fn remove_empty_parents(root: &Path, file: &Path) {
    let mut directory = file.parent();
    while let Some(current) = directory
        && current != root
        && current.starts_with(root)
    {
        // A directory that still holds anything, such as node_modules, stops the walk.
        if fs::remove_dir(current).is_err() {
            break;
        }
        directory = current.parent();
    }
}

// ---------------------------------------------------------------- theme

pub fn theme(args: &ThemeArgs, out: Out) -> Result<Value> {
    let style = out.style;
    let project = args.project.clone().unwrap_or_else(|| PathBuf::from("."));
    let palette_file = theme::palette_file(&project);
    if !palette_file.is_file() {
        return Err(Error::Message(format!(
            "{} has no {PALETTE_PATH}, so there is no theme to change. Use --project to point at a project.",
            project.display()
        )));
    }
    // The project's own themes and tokens: it may have added a theme or changed what a
    // semantic color points at.
    let source = Source::Project(&project);
    let themes = source.themes()?;
    let palette = source.palette()?;
    let record = Record::read(&project).ok();
    let names: Vec<&str> = themes.iter().map(|theme| theme.name.as_str()).collect();

    let chosen = match &args.name {
        Some(name) => find_theme(&themes, name)?,
        None if !out.json && prompt::is_interactive() => {
            let applied = themes
                .iter()
                .find(|theme| theme::is_applied(&palette, theme));
            let initial = applied
                .map(|theme| theme.name.as_str())
                .or_else(|| record.as_ref().map(|record| record.theme.as_str()))
                .unwrap_or_default();
            pick_theme(style, &source, &themes, initial)?
        }
        None => {
            return Err(Error::Message(format!(
                "This is not a terminal, so there is no list to pick from. Name the theme: \
                 xds theme <name>. Themes: {}",
                names.join(", ")
            )));
        }
    };

    let update_record = || -> Result<()> {
        if let Some(record) = &record
            && record.theme != chosen.name
        {
            let record = Record {
                theme: chosen.name.clone(),
                ..record.clone()
            };
            render::write_file(&project, RECORD, &record.to_file())?;
        }
        Ok(())
    };

    if theme::is_applied(&palette, chosen) {
        if !args.dry_run {
            update_record()?;
        }
        say!(
            out,
            "{PALETTE_PATH} already holds the {} theme.",
            chosen.name
        );
        return Ok(json!({
            "dryRun": args.dry_run,
            "theme": chosen.name,
            "changed": false,
            "tokens": "current",
        }));
    }

    let themed = theme::apply(&palette, chosen)?;
    if args.dry_run {
        say!(
            out,
            "Would apply the {} theme: {PALETTE_PATH} and the generated token files would change.",
            style.bold(&chosen.name)
        );
        say!(out, "{}", style.dim("Dry run: nothing was written."));
        return Ok(json!({
            "dryRun": true,
            "theme": chosen.name,
            "changed": true,
            "tokens": "would-regenerate",
        }));
    }
    fs::write(&palette_file, themed).context(palette_file.display())?;
    let tokens = match theme::regenerate(&project) {
        Regenerated::Done => {
            say!(
                out,
                "Applied the {} theme and regenerated the token files.",
                style.bold(&chosen.name)
            );
            "regenerated"
        }
        Regenerated::Skipped(reason) => {
            print_stale(out, &chosen.name, &reason);
            "stale"
        }
        Regenerated::Failed(output) => {
            // The generator checks contrast before it writes, so the generated files are still
            // the old ones. Put the palette back to match them.
            fs::write(&palette_file, &palette).context(palette_file.display())?;
            return Err(Error::Message(format!(
                "The generator refused the {} theme, so nothing was changed:\n{output}",
                chosen.name
            )));
        }
    };
    update_record()?;
    Ok(json!({
        "dryRun": false,
        "theme": chosen.name,
        "changed": true,
        "tokens": tokens,
    }))
}
