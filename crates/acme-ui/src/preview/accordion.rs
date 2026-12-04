//! Accordion: one that opens a single item at a time, and one that opens several.

use gpui_kit::{Context, Div, ParentElement as _, SharedString, Styled as _, div, px};

use crate::Accordion;
use crate::AccordionItem;

use super::DesignPreview;
use super::Look;
use super::labelled;
use super::section;

const QUESTIONS: [(&str, &str, &str); 3] = [
    (
        "cancel",
        "Can I cancel at any time?",
        "Yes. Your plan stays active until the end of the period you paid for, and nothing is charged after that.",
    ),
    (
        "devices",
        "How many devices can I use?",
        "Up to five at once. Signing in on a sixth signs out the one used least recently.",
    ),
    (
        "offline",
        "Can I watch offline?",
        "Download a video from its menu, and it stays on the device for thirty days.",
    ),
];

const SETTINGS: [(&str, &str, &str, &str); 3] = [
    (
        "playback",
        "Playback",
        "Autoplay and quality",
        "Autoplay starts the next video when one ends. Quality follows the connection unless it is set here.",
    ),
    (
        "captions",
        "Captions",
        "Shown for every video",
        "Captions are drawn in the language of the app when the video has them.",
    ),
    (
        "privacy",
        "Privacy",
        "History is kept",
        "What you watch is kept for recommendations. Pause the history to stop it.",
    ),
];

/// The items each accordion has open.
pub(super) struct State {
    faq: Vec<SharedString>,
    settings_open: Vec<SharedString>,
}

impl Default for State {
    fn default() -> Self {
        Self {
            faq: vec!["cancel".into()],
            settings_open: vec!["playback".into(), "captions".into()],
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let state = &preview.accordion;
    section("Accordion", t)
        .child(
            labelled("single", secondary, t, dir).items_start().child(
                div().flex_1().max_w(px(560.0)).child(
                    Accordion::new(
                        "questions",
                        QUESTIONS
                            .map(|(value, title, answer)| AccordionItem::new(value, title, answer)),
                    )
                    .expanded(state.faq.clone())
                    .on_change(cx.listener(
                        |this, open: &[SharedString], _, cx| {
                            this.accordion.faq = open.to_vec();
                            cx.notify();
                        },
                    )),
                ),
            ),
        )
        .child(
            labelled("multiple", secondary, t, dir).items_start().child(
                div().flex_1().max_w(px(560.0)).child(
                    Accordion::new(
                        "settings",
                        SETTINGS.map(|(value, title, summary, body)| {
                            AccordionItem::new(value, title, body).description(summary)
                        }),
                    )
                    .multiple(true)
                    .expanded(state.settings_open.clone())
                    .on_change(cx.listener(
                        |this, open: &[SharedString], _, cx| {
                            this.accordion.settings_open = open.to_vec();
                            cx.notify();
                        },
                    )),
                ),
            ),
        )
}
