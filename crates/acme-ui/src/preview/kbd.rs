use super::{Look, section};
use crate::Kbd;
use gpui_kit::{Div, ParentElement as _};

pub(super) fn render(look: Look) -> Div {
    section("Kbd", look.t).child(Kbd::new("Ctrl + K"))
}
