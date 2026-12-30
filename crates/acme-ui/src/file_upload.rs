//! Lets a person choose one or more files via drag-and-drop or a system picker, inspect their
//! names and sizes, follow their upload, and remove them.

use std::ffi::OsStr;
use std::path::Path;
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, ExternalPaths, InteractiveElement as _, IntoElement, ParentElement as _,
    PathPromptOptions, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, accesskit, div, px,
};

use crate::a11y::NodeFlags;
use crate::a11y::a11y_flags;
use crate::a11y::a11y_live;
use crate::components::ButtonVariant;
use crate::components::ControlSize;
use crate::components::button;
use crate::components::field_label;
use crate::components::field_note;
use crate::components::field_outline;
use crate::components::icon_button;
use crate::controls::IconSize;
use crate::controls::ProgressBar;
use crate::controls::icon;
use crate::direction::DirectionalExt as _;
use crate::direction::direction;
use crate::labels::labels;
use crate::theme::TypographyExt as _;
use crate::theme::color;
use crate::theme::palette;
use crate::theme::theme;
use crate::virtual_rows::VIRTUAL_PARTS_ROWS_FROM;
use crate::virtual_rows::VirtualRows;
use crate::virtual_rows::virtual_list;

type FilesHandler = Rc<dyn Fn(&[UploadFile], &mut Window, &mut App)>;

/// Where the upload of an [`UploadFile`] is.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UploadStatus {
    Uploading,
    Uploaded,
    Failed,
}

/// Portable representation of a chosen file across web, desktop, and touch clients.
#[derive(Debug, Clone, PartialEq)]
pub struct UploadFile {
    pub name: SharedString,
    pub size: Option<u64>,
    pub r#type: Option<SharedString>,
    pub uri: Option<SharedString>,
    /// Where its upload is, which the app says as it sends the file: a bar shows under the name
    /// while it goes on, a check once it is there, and `error` where it failed. Without one the
    /// file is only chosen.
    pub status: Option<UploadStatus>,
    /// How far its upload is, from 0 to 1. Without it the bar is one of unknown length.
    pub progress: Option<f32>,
    /// What went wrong with it, in place of the word for an error, while `status` is
    /// [`UploadStatus::Failed`].
    pub error: Option<SharedString>,
}

impl UploadFile {
    pub fn new(name: impl Into<SharedString>) -> Self {
        Self {
            name: name.into(),
            size: None,
            r#type: None,
            uri: None,
            status: None,
            progress: None,
            error: None,
        }
    }

    /// Size of the file in bytes.
    pub const fn size(mut self, size: u64) -> Self {
        self.size = Some(size);
        self
    }

    /// MIME type of the file (for example, `"application/pdf"`).
    pub fn file_type(mut self, file_type: impl Into<SharedString>) -> Self {
        self.r#type = Some(file_type.into());
        self
    }

    /// Local filesystem path or URI.
    pub fn uri(mut self, uri: impl Into<SharedString>) -> Self {
        self.uri = Some(uri.into());
        self
    }

    /// Where its upload is.
    pub const fn status(mut self, status: UploadStatus) -> Self {
        self.status = Some(status);
        self
    }

    /// How far its upload is, from 0 to 1.
    pub const fn progress(mut self, progress: f32) -> Self {
        self.progress = Some(progress);
        self
    }

    /// What went wrong with it.
    pub fn error(mut self, error: impl Into<SharedString>) -> Self {
        self.error = Some(error.into());
        self
    }
}

/// Formats a byte count into a short, readable size label (for example, `"240 KB"`, `"1.5 MB"`).
pub fn format_file_size(bytes: u64) -> String {
    const UNITS: [&str; 4] = ["B", "KB", "MB", "GB"];
    if bytes == 0 {
        return "0 B".to_owned();
    }
    let mut value = bytes as f64;
    let mut unit = 0;
    while value >= 1024.0 && unit < UNITS.len() - 1 {
        value /= 1024.0;
        unit += 1;
    }
    if unit == 0 {
        format!("{bytes} B")
    } else if value >= 10.0 {
        format!("{} {}", value.round() as u64, UNITS[unit])
    } else {
        let rounded = (value * 10.0).round() / 10.0;
        if (rounded - rounded.round()).abs() < 1e-6 {
            format!("{} {}", rounded.round() as u64, UNITS[unit])
        } else {
            format!("{rounded:.1} {}", UNITS[unit])
        }
    }
}

/// Guesses a common MIME type from a file extension so `accept` filters such as `"image/*"` work
/// on dropped or picked local paths.
fn mime_from_extension(path: &Path) -> Option<&'static str> {
    let ext = path
        .extension()
        .and_then(OsStr::to_str)?
        .to_ascii_lowercase();
    Some(match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "pdf" => "application/pdf",
        "txt" => "text/plain",
        "csv" => "text/csv",
        "md" => "text/markdown",
        "json" => "application/json",
        "zip" => "application/zip",
        "mp4" => "video/mp4",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        _ => return None,
    })
}

fn upload_file_from_path(path: &Path) -> UploadFile {
    let name: SharedString = path
        .file_name()
        .and_then(OsStr::to_str)
        .map_or_else(|| path.to_string_lossy().into_owned(), str::to_owned)
        .into();
    let mut file = UploadFile::new(name).uri(path.to_string_lossy().into_owned());
    if let Ok(meta) = std::fs::metadata(path) {
        file = file.size(meta.len());
    }
    if let Some(mime) = mime_from_extension(path) {
        file = file.file_type(mime);
    }
    file
}

/// Whether `file` satisfies a comma-separated HTML `accept` filter (MIME, `type/*`, or `.ext`).
fn matches_accept(file: &UploadFile, accept: Option<&str>) -> bool {
    let Some(raw_accept) = accept else {
        return true;
    };
    let tokens: Vec<&str> = raw_accept
        .split(',')
        .map(str::trim)
        .filter(|token| !token.is_empty())
        .collect();
    if tokens.is_empty() {
        return true;
    }
    let name = file.name.to_lowercase();
    let mime = file
        .r#type
        .as_deref()
        .filter(|mime| !mime.is_empty())
        .or_else(|| mime_from_extension(Path::new(file.name.as_ref())))
        .unwrap_or_default()
        .to_lowercase();
    tokens.into_iter().any(|raw| {
        let token = raw.to_lowercase();
        if token == "*/*" {
            return true;
        }
        if token.starts_with('.') {
            return name.ends_with(&token);
        }
        if let Some(prefix) = token.strip_suffix('*') {
            return mime.starts_with(prefix);
        }
        mime == token
    })
}

#[derive(Clone)]
struct MergeRules {
    multiple: bool,
    max_files: Option<usize>,
    max_file_size: Option<u64>,
    accept: Option<SharedString>,
}

/// Filters and merges newly dropped or picked files into `current`, returning `None` when no
/// incoming file passes the filter rules or the resulting list would be unchanged.
fn merge_uploaded_files(
    current: &[UploadFile],
    incoming: &[UploadFile],
    rules: &MergeRules,
) -> Option<Vec<UploadFile>> {
    let accept = rules.accept.as_deref();
    let valid: Vec<UploadFile> = incoming
        .iter()
        .filter(|file| {
            if !matches_accept(file, accept) {
                return false;
            }
            if let Some(max_size) = rules.max_file_size
                && let Some(size) = file.size
                && size > max_size
            {
                return false;
            }
            true
        })
        .cloned()
        .collect();
    if valid.is_empty() {
        return None;
    }
    if !rules.multiple {
        let next = vec![valid[0].clone()];
        return (next.as_slice() != current).then_some(next);
    }
    let limit = rules.max_files.map_or(usize::MAX, |max| max.max(1));
    let mut merged = current.to_vec();
    for file in valid {
        if merged.len() >= limit {
            break;
        }
        let duplicate = merged
            .iter()
            .any(|existing| existing.name == file.name && existing.size == file.size);
        if !duplicate {
            merged.push(file);
        }
    }
    (merged.as_slice() != current).then_some(merged)
}

/// Keyed state kept across frames so an in-flight system file picker cannot be opened twice and
/// its async callback always merges against the latest files, rules, disabled state, and handler.
struct FileUploadState {
    picking: bool,
    files: Vec<UploadFile>,
    disabled: bool,
    rules: MergeRules,
    on_files_change: Option<FilesHandler>,
}

/// A labelled file drop zone and picker with a removable list of chosen files.
#[derive(IntoElement)]
pub struct FileUpload {
    style: StyleRefinement,
    id: ElementId,
    label: SharedString,
    files: Vec<UploadFile>,
    accept: Option<SharedString>,
    multiple: bool,
    max_files: Option<usize>,
    max_file_size: Option<u64>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    browse_label: Option<SharedString>,
    drop_label: Option<SharedString>,
    remove_label: Option<SharedString>,
    on_files_change: Option<FilesHandler>,
}

impl FileUpload {
    /// `label` is drawn above the drop zone and names the upload region for assistive technology.
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            label: label.into(),
            files: Vec::new(),
            accept: None,
            multiple: false,
            max_files: None,
            max_file_size: None,
            description: None,
            error: None,
            disabled: false,
            browse_label: None,
            drop_label: None,
            remove_label: None,
            on_files_change: None,
        }
    }

    /// Chosen files shown in the list below the drop zone.
    pub fn files(mut self, files: impl IntoIterator<Item = UploadFile>) -> Self {
        self.files = files.into_iter().collect();
        self
    }

    /// Comma-separated MIME types or file extensions (for example, `"image/*,.pdf"`).
    pub fn accept(mut self, accept: impl Into<SharedString>) -> Self {
        self.accept = Some(accept.into());
        self
    }

    /// Allows dropping or picking more than one file. Defaults to false.
    pub const fn multiple(mut self, multiple: bool) -> Self {
        self.multiple = multiple;
        self
    }

    /// Maximum number of files kept when [`multiple`](Self::multiple) is enabled.
    pub const fn max_files(mut self, max_files: usize) -> Self {
        self.max_files = Some(max_files);
        self
    }

    /// Maximum size of a single file in bytes.
    pub const fn max_file_size(mut self, max_file_size: u64) -> Self {
        self.max_file_size = Some(max_file_size);
        self
    }

    /// Help shown under the upload region. Replaced by [`error`](Self::error) while there is one.
    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    /// Validation or upload error message, announced as an assertive alert.
    pub fn error(mut self, error: Option<impl Into<SharedString>>) -> Self {
        self.error = error.map(Into::into);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// Overrides `browse_files` from the registered [`Labels`](crate::Labels).
    pub fn browse_label(mut self, label: impl Into<SharedString>) -> Self {
        self.browse_label = Some(label.into());
        self
    }

    /// Overrides `drop_files` from the registered [`Labels`](crate::Labels).
    pub fn drop_label(mut self, label: impl Into<SharedString>) -> Self {
        self.drop_label = Some(label.into());
        self
    }

    /// Overrides `remove_item` from the registered [`Labels`](crate::Labels) (`{name}` is
    /// replaced with the file name).
    pub fn remove_label(mut self, label: impl Into<SharedString>) -> Self {
        self.remove_label = Some(label.into());
        self
    }

    /// Called with the updated list whenever files are dropped, picked, or removed.
    pub fn on_files_change(
        mut self,
        handler: impl Fn(&[UploadFile], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_files_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for FileUpload {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for FileUpload {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let current_labels = labels(cx);
        let disabled = self.disabled;
        let invalid = self.error.is_some();
        let radius = px(t.radius.md);

        let browse_text = self.browse_label.unwrap_or(current_labels.browse_files);
        let drop_text = self.drop_label.unwrap_or(current_labels.drop_files);
        let remove_template = self.remove_label.unwrap_or(current_labels.remove_item);
        let help = self.error.clone().or_else(|| self.description.clone());

        let rules = MergeRules {
            multiple: self.multiple,
            max_files: self.max_files,
            max_file_size: self.max_file_size,
            accept: self.accept,
        };
        let state = window.use_keyed_state((self.id.clone(), "file-upload"), cx, |_, _| {
            FileUploadState {
                picking: false,
                files: Vec::new(),
                disabled: false,
                rules: MergeRules {
                    multiple: false,
                    max_files: None,
                    max_file_size: None,
                    accept: None,
                },
                on_files_change: None,
            }
        });
        // Keep the latest props and handler in keyed state without notifying, so an async file
        // picker callback never merges against a stale frame's snapshot.
        state.update(cx, |state, _| {
            state.files.clone_from(&self.files);
            state.disabled = disabled;
            state.rules = rules;
            state.on_files_change.clone_from(&self.on_files_change);
        });
        let files_rc = Rc::new(self.files);

        let browse_button = {
            let state = state.clone();
            let prompt_title = self.label.clone();
            button((self.id.clone(), "browse"), browse_text)
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .disabled(disabled)
                .on_click(move |_, window, cx| {
                    let multiple = state.update(cx, |state, _| {
                        if state.disabled || state.picking {
                            return None;
                        }
                        state.picking = true;
                        Some(state.rules.multiple)
                    });
                    let Some(multiple) = multiple else {
                        return;
                    };
                    let receiver = cx.prompt_for_paths(PathPromptOptions {
                        files: true,
                        directories: false,
                        multiple,
                        prompt: Some(prompt_title.clone()),
                    });
                    let state = state.clone();
                    window
                        .spawn(cx, async move |cx| {
                            let incoming = match receiver.await {
                                Ok(Ok(Some(paths))) => Some(
                                    paths
                                        .iter()
                                        .map(|path| upload_file_from_path(path))
                                        .collect::<Vec<_>>(),
                                ),
                                _ => None,
                            };
                            let _ = cx.update(|window, cx| {
                                let call = state.update(cx, |state, _| {
                                    state.picking = false;
                                    if state.disabled {
                                        return None;
                                    }
                                    let incoming = incoming.as_deref()?;
                                    let next =
                                        merge_uploaded_files(&state.files, incoming, &state.rules)?;
                                    let handler = state.on_files_change.clone()?;
                                    Some((handler, next))
                                });
                                if let Some((handler, next)) = call {
                                    handler(&next, window, cx);
                                }
                            });
                        })
                        .detach();
                })
        };

        let drop_zone = {
            let state_for_drop = state;
            let focus_border = color(c.field_border_focus);
            let drag_bg = color(c.background_surface);
            div()
                .id((self.id.clone(), "dropzone"))
                .flex()
                .flex_col()
                .items_center()
                .justify_center()
                .gap(px(t.space.s2))
                .w_full()
                .px(px(t.space.s4))
                .py(px(t.space.s6))
                .rounded(radius)
                .border(px(t.border.width_thin))
                .border_dashed()
                .border_color(color(if invalid {
                    c.field_border_invalid
                } else {
                    c.field_border
                }))
                .bg(color(if disabled {
                    c.background_disabled
                } else {
                    c.field_background
                }))
                .when(!disabled, |zone| {
                    zone.drag_over::<ExternalPaths>(move |style, _, _, _| {
                        style.border_color(focus_border).bg(drag_bg)
                    })
                    .on_drop::<ExternalPaths>(move |paths, window, cx| {
                        let incoming: Vec<UploadFile> = paths
                            .paths()
                            .iter()
                            .map(|path| upload_file_from_path(path))
                            .collect();
                        let call = {
                            let state = state_for_drop.read(cx);
                            if state.disabled {
                                None
                            } else {
                                merge_uploaded_files(&state.files, &incoming, &state.rules)
                                    .and_then(|next| {
                                        state.on_files_change.clone().map(|handler| (handler, next))
                                    })
                            }
                        };
                        if let Some((handler, next)) = call {
                            handler(&next, window, cx);
                        }
                    })
                })
                .child(
                    icon(tokens::Icon::CloudUpload)
                        .icon_size(IconSize::Lg)
                        .text_color(color(if disabled {
                            c.text_disabled
                        } else {
                            c.text_secondary
                        })),
                )
                .child(
                    div()
                        .typography(t.typography.detail)
                        .text_color(color(if disabled {
                            c.text_disabled
                        } else {
                            c.text_secondary
                        }))
                        .child(drop_text),
                )
                .child(browse_button)
        };

        let long = files_rc.len() >= VIRTUAL_PARTS_ROWS_FROM;
        let file_list = (!files_rc.is_empty()).then(|| {
            let draw = {
                let (id, files_rc) = (self.id.clone(), files_rc.clone());
                let (success_label, error_label) =
                    (current_labels.status_success, current_labels.status_error);
                let on_files_change = self.on_files_change.clone();
                move |index: usize| {
                    let file = &files_rc[index];
                    let remove_label: SharedString =
                        remove_template.replace("{name}", file.name.as_ref()).into();
                    let files_for_remove = files_rc.clone();
                    let on_files_change = on_files_change.clone();
                    let size_text = file.size.map(format_file_size);
                    let failed = file.status == Some(UploadStatus::Failed);
                    let failure = failed.then(|| {
                        let failure = file.error.clone().unwrap_or_else(|| error_label.clone());
                        let line = div()
                            .id((id.clone(), format!("failure-{index}")))
                            .role(Role::Status)
                            .aria_label(failure.clone())
                            .aria_value(failure.clone())
                            // In a long list a row is as high as its lines are said to be.
                            .when(long, Styled::truncate)
                            .typography(t.typography.footnote)
                            .text_color(color(c.status_danger));
                        a11y_live(line.child(failure), accesskit::Live::Polite)
                    });
                    let uploaded = (file.status == Some(UploadStatus::Uploaded)).then(|| {
                        div()
                            .id((id.clone(), format!("uploaded-{index}")))
                            .role(Role::Image)
                            .aria_label(success_label.clone())
                            .child(
                                icon(tokens::Icon::Check)
                                    .icon_size(IconSize::Sm)
                                    .text_color(color(c.status_success)),
                            )
                    });
                    let sending = (file.status == Some(UploadStatus::Uploading)).then(|| {
                        div()
                            .py(px(t.space.s1))
                            .child(ProgressBar::new(file.progress).label(file.name.clone()))
                    });
                    div()
                        .id((id.clone(), format!("file-{index}")))
                        .role(Role::ListItem)
                        .aria_label(file.name.clone())
                        .flex()
                        .flex_row_in(dir)
                        .items_center()
                        .gap(px(t.space.s2))
                        .w_full()
                        .px(px(t.space.s3))
                        .py(px(t.space.s2))
                        .rounded(radius)
                        .border(px(t.border.width_thin))
                        .border_color(color(c.border_default))
                        .bg(color(if disabled {
                            c.background_disabled
                        } else {
                            c.background_surface
                        }))
                        .child(
                            icon(tokens::Icon::FileText)
                                .icon_size(IconSize::Sm)
                                .text_color(color(if disabled {
                                    c.text_disabled
                                } else if failed {
                                    c.status_danger
                                } else {
                                    c.text_secondary
                                })),
                        )
                        .child(
                            div()
                                .flex_1()
                                .min_w_0()
                                .flex()
                                .flex_col()
                                .text_start_in(dir)
                                .child(
                                    div()
                                        .truncate()
                                        .typography(t.typography.detail)
                                        .text_color(color(if disabled {
                                            c.text_disabled
                                        } else {
                                            c.text_primary
                                        }))
                                        .child(file.name.clone()),
                                )
                                .when(size_text.is_some() || uploaded.is_some(), |lines| {
                                    lines.child(
                                        div()
                                            .flex()
                                            .flex_row_in(dir)
                                            .items_center()
                                            .gap(px(t.space.s2))
                                            .typography(t.typography.footnote)
                                            .text_color(color(if disabled {
                                                c.text_disabled
                                            } else {
                                                c.text_secondary
                                            }))
                                            .children(size_text)
                                            .children(uploaded),
                                    )
                                })
                                .children(sending)
                                .children(failure),
                        )
                        .child(
                            icon_button(
                                (id.clone(), format!("remove-{index}")),
                                tokens::Icon::X,
                                remove_label,
                            )
                            .variant(ButtonVariant::Ghost)
                            .control_size(ControlSize::Sm)
                            .disabled(disabled)
                            .on_click(move |_, window, cx| {
                                let next: Vec<UploadFile> = files_for_remove
                                    .iter()
                                    .enumerate()
                                    .filter(|&(i, _)| i != index)
                                    .map(|(_, item)| item.clone())
                                    .collect();
                                if let Some(handler) = &on_files_change {
                                    handler(&next, window, cx);
                                }
                            }),
                        )
                        .into_any_element()
                }
            };
            let count = files_rc.len();
            let list = div()
                .id((self.id.clone(), "files"))
                .role(Role::List)
                .aria_label(self.label.clone())
                .flex()
                .flex_col()
                .gap(px(t.space.s2))
                .w_full();
            // A long list draws the files in view (`virtual_rows`): a file is as high as its
            // name, and what is said of it under that.
            if long {
                let rows = virtual_list((self.id.clone(), "virtual"), window, cx);
                let named =
                    t.typography.detail.line_height_px() + (t.space.s2 + t.border.width_thin) * 2.0;
                let line = t.typography.footnote.line_height_px();
                let bar = t.pointer.progress + t.space.s1 * 2.0;
                let kinds = files_rc.clone();
                list.child(
                    VirtualRows::new(&rows, count, px(named + line), move |index, _, _| {
                        draw(index)
                    })
                    .kinds(move |index| {
                        let file = &kinds[index];
                        let detailed =
                            file.size.is_some() || file.status == Some(UploadStatus::Uploaded);
                        let (under, room) = match file.status {
                            Some(UploadStatus::Uploading) => (1, bar),
                            Some(UploadStatus::Failed) => (2, line),
                            Some(UploadStatus::Uploaded) | None => (0, 0.0),
                        };
                        (
                            under * 2 + u32::from(detailed),
                            named + room + if detailed { line } else { 0.0 },
                        )
                    })
                    .gap(px(t.space.s2)),
                )
            } else {
                list.children((0..count).map(draw))
            }
        });

        let note = field_note(
            (self.id.clone(), "note").into(),
            self.error,
            self.description,
            t,
            c,
        );

        let mut root = div()
            .id(self.id)
            .role(Role::Group)
            .aria_label(self.label.clone())
            .when_some(help, |root, help| root.aria_description(help))
            .flex()
            .flex_col()
            .gap(px(t.space.s2))
            .w_full()
            .text_start_in(dir)
            .child(field_label(self.label, disabled, t, c))
            .child(field_outline(invalid, radius, t, c, drop_zone))
            .children(file_list)
            .children(note);
        root.style().refine(&self.style);
        a11y_flags(
            root,
            NodeFlags {
                disabled,
                invalid,
                ..NodeFlags::default()
            },
        )
    }
}

#[cfg(test)]
mod tests {
    use super::{MergeRules, UploadFile, format_file_size, matches_accept, merge_uploaded_files};

    #[test]
    fn format_file_size_formats_bytes_through_gigabytes() {
        assert_eq!(format_file_size(0), "0 B");
        assert_eq!(format_file_size(512), "512 B");
        assert_eq!(format_file_size(1024), "1 KB");
        assert_eq!(format_file_size(1536), "1.5 KB");
        assert_eq!(format_file_size(245_760), "240 KB");
        assert_eq!(format_file_size(1_572_864), "1.5 MB");
        assert_eq!(format_file_size(2_147_483_648), "2 GB");
    }

    #[test]
    fn accept_matching_handles_extensions_wildcards_and_exact_mimes() {
        let png = UploadFile::new("photo.PNG").file_type("image/png");
        let inferred_png = UploadFile::new("photo.png");
        let pdf = UploadFile::new("report.pdf").file_type("application/pdf");
        let unknown = UploadFile::new("README");
        assert!(matches_accept(&png, None));
        assert!(matches_accept(&png, Some("")));
        assert!(matches_accept(&png, Some("image/*,.pdf")));
        assert!(matches_accept(&inferred_png, Some("image/*")));
        assert!(matches_accept(&inferred_png, Some("image/png")));
        assert!(!matches_accept(&inferred_png, Some("application/pdf")));
        assert!(!matches_accept(&unknown, Some("image/*")));
        assert!(matches_accept(&pdf, Some("image/*,.pdf")));
        assert!(matches_accept(&png, Some(".png")));
        assert!(matches_accept(&pdf, Some("application/pdf")));
        assert!(!matches_accept(&pdf, Some("image/*")));
        assert!(matches_accept(&pdf, Some("*/*")));
    }

    #[test]
    fn merge_enforces_accept_size_deduplication_multiple_and_max_files() {
        let pdf = UploadFile::new("brief.pdf")
            .size(1_000)
            .file_type("application/pdf");
        let big = UploadFile::new("huge.pdf")
            .size(10_000)
            .file_type("application/pdf");
        let img = UploadFile::new("logo.png").size(500).file_type("image/png");

        // Single mode replaces existing file with first valid incoming file.
        let single_rules = MergeRules {
            multiple: false,
            max_files: None,
            max_file_size: Some(5_000),
            accept: Some(".pdf".into()),
        };
        assert_eq!(
            merge_uploaded_files(
                std::slice::from_ref(&img),
                &[big.clone(), pdf.clone()],
                &single_rules
            ),
            Some(vec![pdf.clone()])
        );
        // All incoming files rejected -> None.
        assert_eq!(
            merge_uploaded_files(&[], &[big, img.clone()], &single_rules),
            None
        );

        // Multiple mode deduplicates and enforces max_files.
        let multi_rules = MergeRules {
            multiple: true,
            max_files: Some(2),
            max_file_size: Some(5_000),
            accept: None,
        };
        let doc = UploadFile::new("notes.txt").size(200);
        let merged = merge_uploaded_files(
            std::slice::from_ref(&pdf),
            &[pdf.clone(), img.clone(), doc],
            &multi_rules,
        )
        .expect("valid files merge");
        assert_eq!(merged, vec![pdf, img]);
    }

    #[test]
    fn merge_returns_none_for_noop_duplicates_and_full_limit() {
        let pdf = UploadFile::new("brief.pdf")
            .size(1_000)
            .file_type("application/pdf");
        let img = UploadFile::new("logo.png").size(500).file_type("image/png");
        let doc = UploadFile::new("notes.txt").size(200);

        let multi_rules = MergeRules {
            multiple: true,
            max_files: Some(2),
            max_file_size: None,
            accept: None,
        };
        // All incoming files are already present -> no-op.
        assert_eq!(
            merge_uploaded_files(
                std::slice::from_ref(&pdf),
                std::slice::from_ref(&pdf),
                &multi_rules
            ),
            None
        );
        // Already at max_files limit -> no-op even when incoming file is new.
        assert_eq!(
            merge_uploaded_files(
                &[pdf.clone(), img],
                std::slice::from_ref(&doc),
                &multi_rules
            ),
            None
        );
        // Single mode receiving the exact same file already selected -> no-op.
        let single_rules = MergeRules {
            multiple: false,
            max_files: None,
            max_file_size: None,
            accept: None,
        };
        assert_eq!(
            merge_uploaded_files(
                std::slice::from_ref(&pdf),
                std::slice::from_ref(&pdf),
                &single_rules
            ),
            None
        );
    }
}
