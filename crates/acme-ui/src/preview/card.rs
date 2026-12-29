//! Card: a card with avatars, progress and spinners, a card with media, and cards to choose.

use std::path::PathBuf;

use gpui_kit::{
    Context, Div, ObjectFit, ParentElement as _, Styled as _, StyledImage as _, div, img, px,
};

use crate::Avatar;
use crate::AvatarSize;
use crate::AvatarStack;
use crate::Person;
use crate::ProgressBar;
use crate::SpinnerSize;
use crate::TextVariant;
use crate::card;
use crate::color;
use crate::divider;
use crate::spinner;
use crate::text;

use super::DesignPreview;
use super::Look;
use super::labelled;
use super::row;
use super::section;

const PLANS: [(&str, &str); 2] = [
    ("Monthly", "Pay as you go, and stop at any time."),
    ("Yearly", "Two months free, paid once a year."),
];

const TEAM: [&str; 7] = [
    "Ada Lovelace",
    "Grace Hopper",
    "Katherine Johnson",
    "Alan Turing",
    "Hedy Lamarr",
    "Edsger Dijkstra",
    "Barbara Liskov",
];

/// The plan chosen among the cards.
pub(super) struct State {
    plan: usize,
}

impl Default for State {
    fn default() -> Self {
        Self { plan: 1 }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let portrait = &preview.pictures.portrait;
    let plans = PLANS
        .into_iter()
        .enumerate()
        .map(|(index, (name, terms))| {
            card(cx)
                .w(px(260.0))
                .selected(preview.card.plan == index)
                .on_press(
                    ("plan", index),
                    cx.listener(move |this, _, _, cx| {
                        this.card.plan = index;
                        cx.notify();
                    }),
                )
                .child(text(name).variant(TextVariant::Heading))
                .child(
                    text(terms)
                        .variant(TextVariant::Body)
                        .text_color(color(secondary)),
                )
        })
        .collect::<Vec<_>>();

    section("Card", t)
        .child(
            card(cx)
                .child(text("Weekly report").variant(TextVariant::Heading))
                .child(
                    text("A card groups related content.")
                        .variant(TextVariant::Body)
                        .text_color(color(secondary)),
                )
                .child(divider(cx))
                .child(
                    labelled("avatar", secondary, t, dir)
                        .child(Avatar::new("Ada Lovelace").avatar_size(AvatarSize::Sm))
                        .child(Avatar::new("Ada Lovelace"))
                        .child(Avatar::new("Grace Hopper").avatar_size(AvatarSize::Lg))
                        .child(Avatar::new("Katherine Johnson").avatar_size(AvatarSize::Xl)),
                )
                .child(
                    labelled("picture", secondary, t, dir)
                        .child(Avatar::new("Ada Lovelace").src(portrait.clone()))
                        .child(
                            Avatar::new("Ada Lovelace")
                                .avatar_size(AvatarSize::Xl)
                                .src(portrait.clone()),
                        )
                        .child(
                            // No such file: the initials stay.
                            Avatar::new("Grace Hopper")
                                .avatar_size(AvatarSize::Xl)
                                .src(PathBuf::from("/acme/missing/portrait.png")),
                        ),
                )
                .child(
                    labelled("stack", secondary, t, dir)
                        .gap(px(t.space.s5))
                        .child(AvatarStack::new(
                            "stack-three",
                            [
                                Person::new(TEAM[0]).src(portrait.clone()),
                                Person::new(TEAM[1]),
                                Person::new(TEAM[2]),
                            ],
                        ))
                        .child(AvatarStack::new("stack-seven", TEAM))
                        .child(
                            AvatarStack::new("stack-small", TEAM)
                                .avatar_size(AvatarSize::Sm)
                                .max(3)
                                .label("The team"),
                        ),
                )
                .child(
                    labelled("progress", secondary, t, dir).child(
                        div()
                            .w(px(320.0))
                            .flex()
                            .flex_col()
                            .gap(px(t.space.s3))
                            .child(ProgressBar::new(0.6).label("Upload"))
                            .child(ProgressBar::new(None).label("Search")),
                    ),
                )
                .child(
                    labelled("spinner", secondary, t, dir)
                        .child(spinner().spinner_size(SpinnerSize::Sm))
                        .child(spinner().spinner_size(SpinnerSize::Md))
                        .child(spinner().spinner_size(SpinnerSize::Lg).label("Loading")),
                ),
        )
        .child(
            row(t, dir)
                .items_start()
                .gap(px(t.space.s4))
                .child(
                    card(cx)
                        .w(px(260.0))
                        .media(
                            img(preview.pictures.landscape.clone())
                                .w_full()
                                .h(px(120.0))
                                .object_fit(ObjectFit::Cover),
                        )
                        .child(text("With media").variant(TextVariant::Heading))
                        .child(
                            text("The picture runs edge to edge.")
                                .variant(TextVariant::Body)
                                .text_color(color(secondary)),
                        ),
                )
                .children(plans),
        )
}
