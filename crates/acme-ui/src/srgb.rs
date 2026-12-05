//! The editable color model uses sRGB bytes, with HSV only for control geometry.

#[derive(Clone, Copy, Default, PartialEq)]
pub(crate) struct Hsv {
    pub h: f64,
    pub s: f64,
    pub v: f64,
}
pub(crate) fn normalized(input: &str) -> Option<String> {
    let trimmed = input.trim();
    let digits = trimmed.strip_prefix('#').unwrap_or(trimmed);
    if !matches!(digits.len(), 3 | 6) || !digits.bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    let full = if digits.len() == 3 {
        digits.chars().flat_map(|c| [c, c]).collect()
    } else {
        digits.to_owned()
    };
    Some(format!("#{}", full.to_ascii_uppercase()))
}
impl Hsv {
    pub(crate) fn hex(self) -> String {
        let hue = if self.h.is_finite() {
            self.h.rem_euclid(360.)
        } else {
            0.
        };
        let unit = |x: f64| if x.is_finite() { x.clamp(0., 1.) } else { 0. };
        let channel = |n: f64| {
            let k = (n + hue / 60.) % 6.;
            (255. * unit(self.v) * (1. - unit(self.s) * k.min(4. - k).clamp(0., 1.))).round() as u8
        };
        format!("#{:02X}{:02X}{:02X}", channel(5.), channel(3.), channel(1.))
    }
    pub(crate) fn from_hex(input: &str) -> Self {
        let Some(hex) = normalized(input) else {
            return Self::default();
        };
        let channel = |at: usize| {
            f64::from(u8::from_str_radix(&hex[at..at + 2], 16).unwrap_or_default()) / 255.
        };
        let red = channel(1);
        let green = channel(3);
        let blue = channel(5);
        let brightness = red.max(green).max(blue);
        let delta = brightness - red.min(green).min(blue);
        let sector = if delta == 0. {
            0.
        } else if red >= green && red >= blue {
            (green - blue) / delta
        } else if green >= blue {
            2. + (blue - red) / delta
        } else {
            4. + (red - green) / delta
        };
        Self {
            h: (sector * 60.).rem_euclid(360.),
            s: if brightness == 0. {
                0.
            } else {
                delta / brightness
            },
            v: brightness,
        }
    }
}
#[cfg(test)]
mod tests {
    use super::{Hsv, normalized};
    #[test]
    fn srgb_vectors() {
        for hex in [
            "#000000", "#FFFFFF", "#FF0000", "#00FF00", "#0000FF", "#808080", "#12ABEF",
        ] {
            assert_eq!(Hsv::from_hex(hex).hex(), hex);
        }
        assert_eq!(normalized(" #aB0 ").as_deref(), Some("#AABB00"));
        assert!(normalized("#1234").is_none());
        assert!(normalized("#GG8800").is_none());
        assert_eq!(
            Hsv {
                h: f64::INFINITY,
                s: f64::NAN,
                v: 2.
            }
            .hex(),
            "#FFFFFF"
        );
        assert_eq!(
            Hsv {
                h: -120.,
                s: 1.,
                v: 1.
            }
            .hex(),
            "#0000FF"
        );
    }
}
