//! Text fields: single and multiline fields with their parts, and search fields.

use acme_tokens as tokens;
use gpui_kit::component::input::{InputState, TextareaState};
use gpui_kit::{
    AppContext as _, Context, Div, Entity, ParentElement as _, SharedString, Styled as _, Window,
};

use crate::IconSize;
use crate::SearchField;
use crate::TextField;
use crate::TextVariant;
use crate::color;
use crate::icon;
use crate::text;

use super::DesignPreview;
use super::Look;
use super::section;

/// What is typed in the fields, and the last search entered.
pub(super) struct State {
    email: Entity<InputState>,
    password: Entity<InputState>,
    code: Entity<InputState>,
    organization: Entity<InputState>,
    workspace: Entity<InputState>,
    search: Entity<InputState>,
    weight: Entity<InputState>,
    handle: Entity<InputState>,
    about: Entity<TextareaState>,
    message: Entity<TextareaState>,
    search_projects: Entity<InputState>,
    search_people: Entity<InputState>,
    search_files: Entity<InputState>,
    searched: Option<SharedString>,
}

impl State {
    pub(super) fn new(window: &mut Window, cx: &mut Context<DesignPreview>) -> Self {
        let mut field = |placeholder: &'static str| {
            cx.new(|cx| InputState::new(window, cx).placeholder(placeholder))
        };
        let email = field("name@example.com");
        let code = field("000000");
        let organization = field("Acme Inc.");
        let search = field("Search messages");
        let weight = field("0.0");
        let password = cx.new(|cx| {
            InputState::new(window, cx)
                .placeholder("Enter password")
                .default_value("correct horse")
        });
        let handle = cx.new(|cx| {
            InputState::new(window, cx)
                .placeholder("name")
                .default_value("ada")
        });
        let workspace = cx.new(|cx| InputState::new(window, cx).default_value("ws-7f3a9"));
        let mut area = |placeholder: &'static str, value: &'static str| {
            cx.new(|cx| {
                TextareaState::new(window, cx)
                    .placeholder(placeholder)
                    .default_value(value)
            })
        };
        let about = area(
            "A few words about you",
            "Mathematician. I write programs for a machine that is not built yet.",
        );
        let message = area("Write a message", "");
        let mut search_field = |placeholder: &'static str, value: &'static str| {
            cx.new(|cx| {
                InputState::new(window, cx)
                    .placeholder(placeholder)
                    .default_value(value)
            })
        };
        Self {
            email,
            password,
            code,
            organization,
            workspace,
            search,
            weight,
            handle,
            about,
            message,
            search_projects: search_field("Search projects", ""),
            search_people: search_field("Search people", "Ada Lovelace"),
            search_files: search_field("Unavailable offline", ""),
            searched: None,
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look { t, secondary, .. } = look;
    let state = &preview.text_fields;
    let search_fields = [
        SearchField::new("search-projects", "Search projects", &state.search_projects).on_submit(
            cx.listener(|this, query: &SharedString, _, cx| {
                this.text_fields.searched = Some(query.clone());
                cx.notify();
            }),
        ),
        SearchField::new("search-people", "Search people", &state.search_people),
        SearchField::new("search-files", "Search files", &state.search_files).disabled(true),
    ];
    let searched = match &state.searched {
        Some(query) => format!("Searched for “{query}”."),
        None => "Enter searches.".to_owned(),
    };

    section("Text fields", t)
        .child(
            TextField::new("Email", &state.email)
                .description("We send the sign-in code to this address."),
        )
        .child(
            TextField::new("Password", &state.password)
                .secure(true)
                .description("At least 12 characters."),
        )
        .child(
            TextField::new("Sign-in code", &state.code)
                .error(Some("That code is wrong or has expired.")),
        )
        .child(TextField::new("Organization", &state.organization).disabled(true))
        .child(
            TextField::new("Workspace ID", &state.workspace)
                .description("Read-only, to select and copy.")
                .read_only(true),
        )
        .child(
            TextField::new("Search", &state.search)
                .leading(icon(tokens::Icon::Search).icon_size(IconSize::Sm)),
        )
        .child(TextField::new("Weight", &state.weight).trailing("kg"))
        .child(
            TextField::new("Handle", &state.handle)
                .leading("@")
                .description("Letters and digits.")
                .max_length(20),
        )
        .child(
            TextField::multiline("About", &state.about)
                .description("Shown on your profile.")
                .max_length(120),
        )
        .child(
            TextField::multiline("Message", &state.message)
                .rows(2)
                .leading(icon(tokens::Icon::Mail).icon_size(IconSize::Sm))
                .error(Some("Write a message before you send it.")),
        )
        .children(search_fields)
        .child(
            text(searched)
                .variant(TextVariant::Detail)
                .text_color(color(secondary)),
        )
}
