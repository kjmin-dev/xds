//! The pictures the sections show, drawn here from the light palette in both modes as a
//! photograph would be, so the preview shows the same thing with no network.

use std::sync::Arc;

use acme_tokens as tokens;
use gpui_kit::{Image, ImageFormat};

pub(super) struct Pictures {
    pub(super) portrait: Arc<Image>,
    pub(super) landscape: Arc<Image>,
}

impl Pictures {
    pub(super) fn new(t: &tokens::Theme) -> Self {
        Self {
            portrait: portrait(t),
            landscape: landscape(t),
        }
    }
}

fn rgb(color: tokens::Color) -> String {
    format!("rgb({},{},{})", color.r, color.g, color.b)
}

fn picture(svg: String) -> Arc<Image> {
    Arc::new(Image::from_bytes(ImageFormat::Svg, svg.into_bytes()))
}

fn portrait(t: &tokens::Theme) -> Arc<Image> {
    let c = &t.light;
    picture(format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 120 120"><rect width="120" height="120" fill="{wall}"/><circle cx="60" cy="48" r="22" fill="{face}"/><path d="M14 120c0-28 20-44 46-44s46 16 46 44z" fill="{coat}"/></svg>"#,
        wall = rgb(c.accent_subtle_pressed),
        face = rgb(c.background_base),
        coat = rgb(c.accent_default),
    ))
}

fn landscape(t: &tokens::Theme) -> Arc<Image> {
    let c = &t.light;
    picture(format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320" viewBox="0 0 320 160"><rect width="320" height="160" fill="{sky}"/><circle cx="236" cy="52" r="24" fill="{sun}"/><path d="M0 160V104l70-48 64 40 46-26 140 90z" fill="{far}"/><path d="M0 160v-30l96-44 104 52 120-36v58z" fill="{near}"/></svg>"#,
        sky = rgb(c.accent_subtle),
        sun = rgb(c.status_warning),
        far = rgb(c.accent_subtle_pressed),
        near = rgb(c.accent_default),
    ))
}
