//! Days, times of day and numbers as a locale writes them, for the fields and the calendars that
//! show one ([`DatePicker`](crate::DatePicker), [`TimePicker`](crate::TimePicker),
//! [`DateTimePicker`](crate::DateTimePicker), [`NumberField`](crate::NumberField)). What an app
//! gives and hears stays canonical: a `NaiveDate`, `HH:MM` on a 24-hour clock, and an `f64`.

use std::fmt::Write as _;

use chrono::{Locale, NaiveDate, Weekday};
use nsh_core::prelude::{SharedString, locale, locale_settings, try_os};

/// The table of a language whose region has none of its own, as `en-KR` has not. Most languages
/// have one under their own code as the region (`de_DE`); these do not.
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

/// The tag a field formats for: the one the app fixed, else the device's.
pub(crate) fn locale_tag(fixed: Option<&SharedString>) -> SharedString {
    match fixed {
        Some(tag) => tag.clone(),
        // Outside an engine (a unit test of a component's model) there is no device to ask.
        None if try_os().is_some() => SharedString::from(locale().as_str().to_owned()),
        None => SharedString::from("en-US"),
    }
}

/// The language and the region of a BCP 47 tag (`en-US`, `zh-Hans-CN`) or a POSIX name
/// (`ko_KR.UTF-8`).
fn language_and_region(tag: &str) -> (String, Option<String>) {
    let tag = tag.split(['.', '@']).next().unwrap_or_default();
    let mut parts = tag.split(['-', '_']);
    let language = parts.next().unwrap_or_default().to_ascii_lowercase();
    let region = parts
        .rfind(|part| {
            (part.len() == 2 && part.chars().all(|c| c.is_ascii_alphabetic()))
                || (part.len() == 3 && part.chars().all(|c| c.is_ascii_digit()))
        })
        .map(str::to_ascii_uppercase);
    (language, region)
}

/// The glibc table of `tag`: its own first, then its language's, then the POSIX one.
fn table(tag: &str) -> Locale {
    let (language, region) = language_and_region(tag);
    let fallback = LANGUAGE_DEFAULTS
        .iter()
        .find(|(code, _)| *code == language)
        .map_or_else(
            || format!("{language}_{}", language.to_ascii_uppercase()),
            |(_, name)| (*name).to_owned(),
        );
    region
        .map(|region| format!("{language}_{region}"))
        .into_iter()
        .chain([fallback])
        .find_map(|name| Locale::try_from(name.as_str()).ok())
        .unwrap_or(Locale::POSIX)
}

/// `minutes` after midnight under `pattern`, or `None` where the table has a field chrono does
/// not write (some spell their digits with one).
fn formatted(minutes: u32, pattern: &str, locale: Locale) -> Option<String> {
    // chrono formats a time with a locale's names only as part of a moment.
    let moment = NaiveDate::from_ymd_opt(2000, 1, 1)?
        .and_hms_opt(minutes / 60 % 24, minutes % 60, 0)?
        .and_utc();
    let mut out = String::new();
    write!(out, "{}", moment.format_localized(pattern, locale)).ok()?;
    Some(out.trim().to_owned())
}

/// The day a calendar's weeks start on: the device's, which follows its region or is the one the
/// person set there.
pub(crate) fn first_weekday() -> Weekday {
    let from_monday = if try_os().is_some() {
        locale_settings().first_day_of_week as u8 - 1
    } else {
        // Outside an engine it is `en-US`, as in `locale_tag`.
        6
    };
    Weekday::try_from(from_monday).unwrap_or(Weekday::Sun)
}

/// The short names of the days of the week from `first` on, as the calendars lay them out.
pub(crate) fn weekdays(tag: &str, first: Weekday) -> [SharedString; 7] {
    let table = table(tag);
    // January 2024 starts on a Monday.
    std::array::from_fn(|column| {
        let day = (first.num_days_from_monday() + column as u32) % 7 + 1;
        NaiveDate::from_ymd_opt(2024, 1, day).map_or_default(|day| written(day, "%a", table))
    })
}

/// Which of the day, the month and the year a locale's dates start with.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum LeadingField {
    Month,
    Day,
    Year,
}

fn leading_field(table: Locale) -> LeadingField {
    let short = pure_rust_locales::locale_match!(table => LC_TIME::D_FMT);
    let at = |fields: &[&str]| {
        let places = fields.iter().filter_map(|field| short.find(field));
        places.min().unwrap_or(usize::MAX)
    };
    let (day, month, year) = (at(&["%d", "%e"]), at(&["%m"]), at(&["%Y", "%y"]));
    if year < month && year < day {
        LeadingField::Year
    } else if day < month {
        LeadingField::Day
    } else {
        LeadingField::Month
    }
}

/// The table's short form with its numbers unpadded and the full year: "%Y년 %-m월 %-d일".
fn spelled_short(table: Locale) -> String {
    pure_rust_locales::locale_match!(table => LC_TIME::D_FMT)
        .replace("%m", "%-m")
        .replace("%d", "%-d")
        .replace("%e", "%-d")
        .replace("%y", "%Y")
}

fn written(day: NaiveDate, pattern: &str, table: Locale) -> SharedString {
    let text = day.format_localized(pattern, table).to_string();
    SharedString::from(text.trim().to_owned())
}

/// A day as a field shows it: "Mar 10, 2026", "10 Mar 2026", "2026년 3월 10일". The same forms as
/// GPUI's `CalendarLocale`, from the same tables.
pub(crate) fn medium_date(day: NaiveDate, tag: &str) -> SharedString {
    let table = table(tag);
    match leading_field(table) {
        LeadingField::Month => written(day, "%b %-d, %Y", table),
        LeadingField::Day => written(day, "%-d %b %Y", table),
        LeadingField::Year => written(day, &spelled_short(table), table),
    }
}

/// The name of a day, in full: "Tuesday, March 10, 2026".
pub(crate) fn long_date(day: NaiveDate, tag: &str) -> SharedString {
    let table = table(tag);
    match leading_field(table) {
        LeadingField::Month => written(day, "%A, %B %-d, %Y", table),
        LeadingField::Day => written(day, "%A %-d %B %Y", table),
        LeadingField::Year => written(day, &format!("{} %A", spelled_short(table)), table),
    }
}

/// The month a calendar shows, by any of its days: "March 2026", "2026년 3월".
pub(crate) fn month_year(day: NaiveDate, tag: &str) -> SharedString {
    let table = table(tag);
    if leading_field(table) != LeadingField::Year {
        return written(day, "%B %Y", table);
    }
    // The short form up to the month and the word that follows it, where it has one ("%Y년 %-m월").
    // A form of bare numbers ("%Y-%m-%d") has none, and takes the name.
    let short = spelled_short(table);
    let spelled = short.split_once("%-m").and_then(|(year, rest)| {
        let word: String = rest.chars().take_while(|c| c.is_alphabetic()).collect();
        (!word.is_empty()).then(|| format!("{year}%-m{word}"))
    });
    written(day, spelled.as_deref().unwrap_or("%Y %B"), table)
}

/// Two in the afternoon, whose hour tells a 12-hour clock from a 24-hour one.
const AFTERNOON: u32 = 14 * 60;

/// Whether times are shown on a 12-hour clock: that of the locale the app fixed, else the one
/// the user chose on the device.
pub(crate) fn twelve_hour(fixed: Option<&SharedString>) -> bool {
    match fixed {
        Some(tag) => writes_twelve_hours(tag),
        None => locale_settings().hour_cycle.twelve_hour(),
    }
}

/// Whether the locale of `tag` writes times on a 12-hour clock.
fn writes_twelve_hours(tag: &str) -> bool {
    formatted(AFTERNOON, "%X", table(tag))
        .is_some_and(|time| !time.contains("14") && time.chars().any(|c| c.is_ascii_digit()))
}

/// A time of day, `minutes` after midnight: "14:30", or with `twelve` "2:30 PM", its morning or
/// afternoon named and placed as the locale of `tag` does ("오후 2:30").
pub(crate) fn time_of_day(minutes: u32, tag: &str, twelve: bool) -> SharedString {
    let twelve_hours = || {
        let locale = table(tag);
        // Half of the tables name no morning and afternoon: "2:30" alone would say neither.
        let named = |locale| formatted(minutes, "%p", locale).filter(|name| !name.is_empty());
        let locale = if named(locale).is_some() {
            locale
        } else {
            Locale::en_US
        };
        let first = formatted(AFTERNOON, "%r", locale)
            .is_some_and(|time| !time.starts_with(|c: char| c.is_ascii_digit()));
        formatted(
            minutes,
            if first { "%p %-I:%M" } else { "%-I:%M %p" },
            locale,
        )
    };
    twelve.then(twelve_hours).flatten().map_or_else(
        || SharedString::from(format!("{:02}:{:02}", minutes / 60 % 24, minutes % 60)),
        SharedString::from,
    )
}

/// Minutes after midnight of a strict `HH:MM` time on a 24-hour clock, or `None`.
pub(crate) fn parse_time(value: &str) -> Option<u32> {
    let (hours, minutes) = value.split_once(':')?;
    if hours.len() != 2 || minutes.len() != 2 {
        return None;
    }
    let (hours, minutes) = (hours.parse::<u32>().ok()?, minutes.parse::<u32>().ok()?);
    (hours < 24 && minutes < 60).then_some(hours * 60 + minutes)
}

/// The languages CLDR writes a decimal comma for. chrono's tables say nothing of numbers, so
/// the one fact a field needs of them is here.
const DECIMAL_COMMA: [&str; 47] = [
    "af", "az", "be", "bg", "br", "bs", "ca", "cs", "da", "de", "el", "es", "et", "eu", "fi", "fo",
    "fr", "fy", "gl", "hr", "hu", "hy", "id", "is", "it", "ka", "kk", "ky", "lt", "lv", "mk", "nb",
    "nl", "nn", "no", "pl", "pt", "ro", "ru", "sk", "sl", "sq", "sr", "sv", "tr", "uk", "vi",
];

/// The regions that write a decimal point where their language elsewhere writes a comma.
const DECIMAL_POINT_REGIONS: [(&str, &[&str]); 3] = [
    ("de", &["CH", "LI"]),
    (
        "es",
        &[
            "419", "CU", "DO", "GT", "HN", "MX", "NI", "PA", "PE", "PR", "SV", "US",
        ],
    ),
    ("it", &["CH"]),
];

/// The mark between a number's whole part and its fraction in the locale of `tag`.
fn decimal_mark(tag: &str) -> char {
    let (language, region) = language_and_region(tag);
    let comma = DECIMAL_COMMA.binary_search(&language.as_str()).is_ok()
        && !DECIMAL_POINT_REGIONS.iter().any(|(code, regions)| {
            *code == language
                && region
                    .as_deref()
                    .is_some_and(|region| regions.contains(&region))
        });
    if comma { ',' } else { '.' }
}

/// `value` in a field, with the locale's decimal mark and no marks between its thousands, which
/// would move the caret while a number is typed.
pub(crate) fn number(value: f64, tag: &str) -> String {
    let text = value.to_string();
    match decimal_mark(tag) {
        '.' => text,
        mark => text.replace('.', &mark.to_string()),
    }
}

/// The mark between a number's thousands in the locale of `tag`.
fn thousands_mark(tag: &str) -> char {
    let (language, region) = language_and_region(tag);
    let region = region.as_deref();
    match language.as_str() {
        "de" if matches!(region, Some("CH" | "LI")) => '\u{2019}',
        "de" if region == Some("AT") => '\u{a0}',
        "it" if region == Some("CH") => '\u{2019}',
        "pt" if region == Some("PT") => '\u{a0}',
        "fr" => '\u{202f}',
        "af" | "be" | "bg" | "cs" | "fi" | "hu" | "hy" | "ka" | "kk" | "ky" | "lt" | "lv"
        | "nb" | "nn" | "no" | "pl" | "ru" | "sk" | "sq" | "sv" | "uk" => '\u{a0}',
        _ if decimal_mark(tag) == ',' => '.',
        _ => ',',
    }
}

/// `value` to read, not to edit: at most two decimals, and the locale's marks.
pub(crate) fn grouped(value: f64, tag: &str) -> String {
    let rounded = (value.abs() * 100.0).round() / 100.0;
    let text = rounded.to_string();
    let (whole, fraction) = text.split_once('.').unwrap_or((&text, ""));
    let mut out = String::new();
    if value < 0.0 && rounded > 0.0 {
        out.push('-');
    }
    for (index, digit) in whole.chars().enumerate() {
        if index > 0 && (whole.len() - index).is_multiple_of(3) {
            out.push(thousands_mark(tag));
        }
        out.push(digit);
    }
    if !fraction.is_empty() {
        out.push(decimal_mark(tag));
        out.push_str(fraction);
    }
    out
}

/// The number typed in a field of the locale of `tag`, or `None` while the text is not one. The
/// marks between thousands are passed over where they stand between groups of three digits.
pub(crate) fn parse_number(text: &str, tag: &str) -> Option<f64> {
    let mark = decimal_mark(tag);
    let text = text.trim();
    let (sign, text) = match text.strip_prefix(['-', '\u{2212}']) {
        Some(rest) => ("-", rest),
        None => ("", text.strip_prefix('+').unwrap_or(text)),
    };
    let (whole, fraction) = text.split_once(mark).unwrap_or((text, ""));
    let grouping = |c: char| {
        c.is_whitespace() || matches!(c, '\'' | '\u{2019}') || (c != mark && matches!(c, '.' | ','))
    };
    let groups: Vec<&str> = whole.split(grouping).collect();
    let digits = |text: &str| text.chars().all(|c| c.is_ascii_digit());
    let grouped = groups.len() == 1
        || ((1..=3).contains(&groups[0].len()) && groups[1..].iter().all(|group| group.len() == 3));
    if !grouped
        || !digits(fraction)
        || !groups.iter().all(|group| digits(group))
        || (whole.is_empty() && fraction.is_empty())
    {
        return None;
    }
    format!("{sign}{}.{fraction}0", groups.concat())
        .parse()
        .ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_number_to_read_has_the_marks_of_its_locale() {
        assert_eq!(grouped(1_234_567.891, "en-US"), "1,234,567.89");
        assert_eq!(grouped(1_234.5, "de-DE"), "1.234,5");
        assert_eq!(grouped(1_234.5, "de-CH"), "1\u{2019}234.5");
        assert_eq!(grouped(1_234.5, "fr-FR"), "1\u{202f}234,5");
        assert_eq!(grouped(-999.0, "ko-KR"), "-999");
        assert_eq!(grouped(f64::from(0.1_f32), "en-US"), "0.1");
        assert_eq!(grouped(-0.001, "en-US"), "0");
    }

    #[test]
    fn the_days_of_the_week_are_the_locales_from_its_first() {
        assert_eq!(
            weekdays("en-US", Weekday::Sun).map(|name| name.to_string()),
            ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        );
        assert_eq!(
            weekdays("ko-KR", Weekday::Mon).map(|name| name.to_string()),
            ["월", "화", "수", "목", "금", "토", "일"]
        );
    }

    #[test]
    fn a_day_is_written_as_the_locale_does() {
        let day = NaiveDate::from_ymd_opt(2026, 3, 10).expect("a day");
        for (tag, medium, long, month) in [
            (
                "en-US",
                "Mar 10, 2026",
                "Tuesday, March 10, 2026",
                "March 2026",
            ),
            (
                "en-GB",
                "10 Mar 2026",
                "Tuesday 10 March 2026",
                "March 2026",
            ),
            (
                "ko-KR",
                "2026년 3월 10일",
                "2026년 3월 10일 화요일",
                "2026년 3월",
            ),
            // No table names English in Korea, so it is that of the language.
            (
                "en-KR",
                "Mar 10, 2026",
                "Tuesday, March 10, 2026",
                "March 2026",
            ),
        ] {
            assert_eq!(medium_date(day, tag).as_str(), medium, "{tag}");
            assert_eq!(long_date(day, tag).as_str(), long, "{tag}");
            assert_eq!(month_year(day, tag).as_str(), month, "{tag}");
        }
    }

    #[test]
    fn a_time_is_shown_on_the_clock_of_the_locale() {
        let shown = |tag| time_of_day(14 * 60 + 5, tag, writes_twelve_hours(tag));
        assert_eq!(shown("en-US"), "2:05 PM");
        assert_eq!(shown("en-GB"), "14:05");
        assert_eq!(shown("de-DE"), "14:05");
        assert_eq!(time_of_day(9 * 60, "de-DE", false), "09:00");
        // Asked for a 12-hour clock, a locale that names no half of the day takes English's.
        assert_eq!(time_of_day(9 * 60, "de-DE", true), "9:00 AM");
        assert_eq!(time_of_day(14 * 60 + 30, "ko-KR", true), "오후 2:30");
    }

    #[test]
    fn a_time_is_read_only_as_hh_mm_on_a_24_hour_clock() {
        assert_eq!(parse_time("09:30"), Some(570));
        assert_eq!(parse_time("24:00"), None);
        assert_eq!(parse_time("9:30"), None);
    }

    #[test]
    fn a_number_has_the_decimal_mark_of_the_locale() {
        assert!(DECIMAL_COMMA.is_sorted());
        assert_eq!(number(1234.5, "de-DE"), "1234,5");
        assert_eq!(number(1234.5, "de-CH"), "1234.5");
        assert_eq!(number(1234.5, "ko-KR"), "1234.5");
        assert_eq!(parse_number("1.234,5", "de-DE"), Some(1234.5));
        assert_eq!(parse_number("1 234,5", "fr-FR"), Some(1234.5));
        assert_eq!(parse_number("1,234.5", "en-US"), Some(1234.5));
        assert_eq!(parse_number("-0,25", "pt-BR"), Some(-0.25));
        // A comma no English number has is no decimal mark, and not one between thousands.
        assert_eq!(parse_number("1,5", "en-US"), None);
        assert_eq!(parse_number("", "en-US"), None);
        assert_eq!(parse_number("12,", "de-DE"), Some(12.0));
        assert_eq!(parse_number("twelve", "en-US"), None);
    }
}
