//! Inputs preview section: `TextField`, `SearchField`, `NumberField`, `PinInput`, `TagInput`, `FormField`, Fieldset, `FileUpload`.

use nsh_core::prelude::*;

use super::section_card;
use crate::components::inputs::{
    Fieldset, FileUpload, FormField, NumberField, PinInput, SearchField, TagInput, TextField,
    UploadFile,
};
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();

    let field = FormField::new("Email")
        .description("Used for release notifications.")
        .required(true)
        .child(TextField::new().placeholder("jane@acme.dev"));

    let search = SearchField::new()
        .label("Filter")
        .placeholder("Filter components...");
    let number = NumberField::new(42.0).label("Quantity").min(0.0).max(999.0);
    let pin = PinInput::new(4).label("Verification code");
    let tags = TagInput::new()
        .label("Tags")
        .placeholder("Add a tag")
        .suggestions(["compose", "flutter", "nsh", "react", "rust", "swift"])
        .values(vec![SharedString::from("rust"), SharedString::from("nsh")]);
    let upload = FileUpload::new()
        .label("Attachments")
        .files(vec![UploadFile::new("tokens.json", 12_480)]);

    let fieldset = Fieldset::new()
        .legend("Profile")
        .description("Basic account fields.")
        .child(field)
        .child(search);

    section_card(
        "Inputs",
        "Text, search, number, PIN, tag inputs, form fields, fieldsets, and file upload.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(fieldset)
            .child(number)
            .child(pin)
            .child(tags)
            .child(upload),
    )
}
