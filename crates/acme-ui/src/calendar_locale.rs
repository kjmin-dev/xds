//! Locale-specific date, time, and number formatting tables derived from glibc locales via
//! `pure-rust-locales` and `sys-locale`. Kept out of `date_picker.rs` so ejected components need
//! neither external crate.

use std::sync::OnceLock;

use chrono::{Locale, NaiveDate, Weekday};

/// Which of the day, the month and the year a locale's dates start with.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum LeadingField {
    Month,
    Day,
    Year,
}

/// The names, the forms of a date and the first day of the week of a locale, so the grid
/// knows nothing of locales. They come from the glibc tables chrono formats with, which have
/// the names and a short numeric form but no medium form: that is made from the names in the
/// order of the short one ("Mar 10, 2026", "10 Mar 2026"), and from the short one itself where
/// it starts with the year and spells its fields ("2026년 3월 10일").
#[derive(Debug, Clone, Copy)]
pub struct CalendarLocale {
    locale: Locale,
    order: LeadingField,
    first_weekday: Weekday,
}

/// The table to use for a language when the system's region has none of its own, as `en-KR`
/// has not. Most languages have one under their own code as the region (`de_DE`); these do
/// not.
const LANGUAGE_DEFAULTS: [(&str, &str); 14] = [
    ("ar", "ar_EG"),
    ("cs", "cs_CZ"),
    ("da", "da_DK"),
    ("el", "el_GR"),
    ("en", "en_US"),
    ("he", "he_IL"),
    ("hi", "hi_IN"),
    ("ja", "ja_JP"),
    ("ko", "ko_KR"),
    ("nb", "nb_NO"),
    ("no", "nb_NO"),
    ("sv", "sv_SE"),
    ("uk", "uk_UA"),
    ("zh", "zh_CN"),
];

impl CalendarLocale {
    /// Numeric fields use the same language-only and region fallback as calendar fields.
    pub const fn number_separators(self) -> (&'static str, &'static str) {
        (
            pure_rust_locales::locale_match!(self.locale => LC_NUMERIC::DECIMAL_POINT),
            pure_rust_locales::locale_match!(self.locale => LC_NUMERIC::THOUSANDS_SEP),
        )
    }

    /// The locale the system runs in, read once.
    pub fn system() -> Self {
        static SYSTEM: OnceLock<CalendarLocale> = OnceLock::new();
        *SYSTEM.get_or_init(|| Self::from_tag(&sys_locale::get_locale().unwrap_or_default()))
    }

    /// The locale for a BCP 47 tag (`en-US`, `zh-Hans-CN`) or a POSIX name (`ko_KR.UTF-8`).
    /// The tag's own table first, then its language's, then the POSIX one: English names
    /// and Sunday.
    pub fn from_tag(tag: &str) -> Self {
        let tag = tag.split(['.', '@']).next().unwrap_or_default();
        let mut parts = tag.split(['-', '_']);
        let language = parts.next().unwrap_or_default().to_ascii_lowercase();
        let region = parts
            .rfind(|part| {
                (part.len() == 2 && part.chars().all(|c| c.is_ascii_alphabetic()))
                    || (part.len() == 3 && part.chars().all(|c| c.is_ascii_digit()))
            })
            .map(str::to_ascii_uppercase);
        let fallback = LANGUAGE_DEFAULTS
            .iter()
            .find(|(code, _)| *code == language)
            .map_or_else(
                || format!("{language}_{}", language.to_ascii_uppercase()),
                |(_, name)| (*name).to_owned(),
            );
        let locale = region
            .map(|region| format!("{language}_{region}"))
            .into_iter()
            .chain([fallback])
            .find_map(|name| Locale::try_from(name.as_str()).ok())
            .unwrap_or(Locale::POSIX);
        Self::new(locale)
    }

    fn new(locale: Locale) -> Self {
        let short = pure_rust_locales::locale_match!(locale => LC_TIME::D_FMT);
        let at = |fields: &[&str]| {
            fields
                .iter()
                .filter_map(|field| short.find(field))
                .min()
                .unwrap_or(usize::MAX)
        };
        let (day, month, year) = (at(&["%d", "%e"]), at(&["%m"]), at(&["%Y", "%y"]));
        let order = if year < month && year < day {
            LeadingField::Year
        } else if day < month {
            LeadingField::Day
        } else {
            LeadingField::Month
        };
        // glibc numbers the days of the week from its base day, which is a Sunday
        // (1997-11-30) in every table; a table that does not say starts on that day.
        let first = pure_rust_locales::locale_match!(locale => LC_TIME::FIRST_WEEKDAY);
        let from_monday = (first.unwrap_or(1) - 1 + 6).rem_euclid(7);
        let first_weekday = Weekday::try_from(from_monday as u8).unwrap_or(Weekday::Sun);
        Self {
            locale,
            order,
            first_weekday,
        }
    }

    pub const fn first_weekday(self) -> Weekday {
        self.first_weekday
    }

    /// The short form with its numbers unpadded and the full year: "%Y년 %-m월 %-d일".
    fn spelled_short(self) -> String {
        pure_rust_locales::locale_match!(self.locale => LC_TIME::D_FMT)
            .replace("%m", "%-m")
            .replace("%d", "%-d")
            .replace("%e", "%-d")
            .replace("%y", "%Y")
    }

    fn format(self, day: NaiveDate, pattern: &str) -> String {
        day.format_localized(pattern, self.locale)
            .to_string()
            .trim()
            .to_owned()
    }

    /// The form the field shows: "Mar 10, 2026".
    pub fn medium(self, day: NaiveDate) -> String {
        match self.order {
            LeadingField::Month => self.format(day, "%b %-d, %Y"),
            LeadingField::Day => self.format(day, "%-d %b %Y"),
            LeadingField::Year => self.format(day, &self.spelled_short()),
        }
    }

    /// A time of day, `minutes` after midnight, on the locale's own clock: "9:30 AM" where its
    /// table writes times on a 12-hour clock, with the morning or the afternoon where that
    /// table puts it ("오후 2:30"), and "14:30" elsewhere.
    pub fn time(self, minutes: u32) -> String {
        // chrono formats a time with a locale's names only as part of a moment.
        let Some(time) = NaiveDate::from_ymd_opt(2000, 1, 1)
            .and_then(|day| day.and_hms_opt(minutes / 60 % 24, minutes % 60, 0))
            .map(|moment| moment.and_utc())
        else {
            return String::new();
        };
        let short = pure_rust_locales::locale_match!(self.locale => LC_TIME::T_FMT);
        let twelve = ["%r", "%I", "%l"].iter().any(|field| short.contains(field));
        let pattern = if !twelve {
            "%H:%M"
        } else if pure_rust_locales::locale_match!(self.locale => LC_TIME::T_FMT_AMPM)
            .starts_with("%p")
        {
            "%p %-I:%M"
        } else {
            "%-I:%M %p"
        };
        time.format_localized(pattern, self.locale)
            .to_string()
            .trim()
            .to_owned()
    }

    /// The name of a day, in full: "Tuesday, March 10, 2026".
    pub fn long(self, day: NaiveDate) -> String {
        match self.order {
            LeadingField::Month => self.format(day, "%A, %B %-d, %Y"),
            LeadingField::Day => self.format(day, "%A %-d %B %Y"),
            LeadingField::Year => self.format(day, &format!("{} %A", self.spelled_short())),
        }
    }

    /// The month and year the calendar shows: "March 2026", "2026년 3월".
    pub fn month_year(self, day: NaiveDate) -> String {
        if self.order == LeadingField::Year {
            // The short form up to the month and the word that follows it, where it has one
            // ("%Y년 %-m월"). A form of bare numbers ("%Y-%m-%d") has none, and takes the name.
            let short = self.spelled_short();
            if let Some(at) = short.find("%-m") {
                let rest = &short[at + 3..];
                let word = rest
                    .char_indices()
                    .take_while(|(_, c)| c.is_alphabetic())
                    .last()
                    .map(|(index, c)| index + c.len_utf8());
                if let Some(word) = word {
                    return self.format(day, &short[..at + 3 + word]);
                }
            }
            return self.format(day, "%Y %B");
        }
        self.format(day, "%B %Y")
    }

    /// The days of the week from the first, each with its initial and its full name. glibc
    /// has no narrow names, so the initial is the first letter of the short one.
    pub fn weekdays(self) -> [(String, String); 7] {
        let short = pure_rust_locales::locale_match!(self.locale => LC_TIME::ABDAY);
        let long = pure_rust_locales::locale_match!(self.locale => LC_TIME::DAY);
        let mut day = self.first_weekday;
        std::array::from_fn(|_| {
            let index = day.num_days_from_sunday() as usize;
            day = day.succ();
            let initial = short[index].trim().chars().take(1).collect::<String>();
            (initial.to_uppercase(), long[index].to_owned())
        })
    }
}
