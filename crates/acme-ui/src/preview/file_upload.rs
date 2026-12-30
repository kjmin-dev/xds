//! `FileUpload`: multi-file drop zone with chosen files, error state, and disabled state.

use gpui_kit::{Context, Div, ParentElement as _, Styled as _, div, px};

use crate::DirectionalExt as _;
use crate::FileUpload;
use crate::UploadFile;
use crate::UploadStatus;

use super::DesignPreview;
use super::Look;
use super::section;

pub(super) struct State {
    attachments: Vec<UploadFile>,
    contract: Vec<UploadFile>,
}

impl Default for State {
    fn default() -> Self {
        Self {
            attachments: vec![
                UploadFile::new("Project brief.pdf")
                    .size(2_516_582)
                    .file_type("application/pdf"),
                UploadFile::new("Wireframes.png")
                    .size(430_080)
                    .file_type("image/png"),
            ],
            contract: Vec::new(),
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look { t, dir, .. } = look;
    let state = &preview.file_upload;
    section("FileUpload", t).child(
        div()
            .flex()
            .flex_row_in(dir)
            .flex_wrap()
            .items_start()
            .gap(px(t.space.s4))
            .child(
                div().w(px(300.0)).child(
                    FileUpload::new("attachments", "Attachments")
                        .files(state.attachments.clone())
                        .accept(".pdf,.png,.jpg")
                        .multiple(true)
                        .max_files(5)
                        .description("PDF or images, up to 5 files.")
                        .on_files_change(cx.listener(|this, files: &[UploadFile], _, cx| {
                            this.file_upload.attachments = files.to_vec();
                            cx.notify();
                        })),
                ),
            )
            .child(
                div().w(px(300.0)).child(
                    FileUpload::new("contract", "Signed contract")
                        .files(state.contract.clone())
                        .accept(".pdf")
                        .error(
                            state
                                .contract
                                .is_empty()
                                .then_some("Upload a signed PDF before continuing."),
                        )
                        .on_files_change(cx.listener(|this, files: &[UploadFile], _, cx| {
                            this.file_upload.contract = files.to_vec();
                            cx.notify();
                        })),
                ),
            )
            .child(
                div().w(px(300.0)).child(
                    FileUpload::new("sent-files", "Being sent")
                        .files([
                            UploadFile::new("interview.mp4")
                                .size(84_934_656)
                                .status(UploadStatus::Uploading)
                                .progress(0.6),
                            UploadFile::new("notes.pdf")
                                .size(184_320)
                                .status(UploadStatus::Uploaded),
                            UploadFile::new("scan.tiff")
                                .size(52_428_800)
                                .status(UploadStatus::Failed)
                                .error("The connection was lost."),
                        ])
                        .multiple(true),
                ),
            )
            .child(
                div().w(px(300.0)).child(
                    FileUpload::new("archived-files", "Archived files")
                        .files([UploadFile::new("Q1 summary.pdf").size(1_258_291)])
                        .disabled(true),
                ),
            ),
    )
}
