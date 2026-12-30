use acme_ui_nsh::{Sidebar, SidebarItem, SidebarSection};

use super::*;

const DEVICES: [Device; 3] = [Device::Desktop, PHONES[0], PHONES[1]];

fn places(collapsed: bool) -> Sidebar {
    let item = |value: &'static str, label: &'static str| {
        SidebarItem::new(value, label).icon(tokens::Icon::Bookmark)
    };
    Sidebar::new([
        SidebarSection::new([item("home", "Home")]),
        SidebarSection::new([item("saved", "Saved").badge("12"), item("people", "People")])
            .title("Library"),
    ])
    .label("Main")
    .value("saved")
    .collapsed(collapsed)
}

/// The names of the places, and which of them says that it is selected.
fn said(app: &Headless) -> Vec<(String, bool)> {
    let count = app.screen().count("role:button").expect("the places");
    (0..count)
        .map(|nth| {
            let selector = format!("role:button >> nth={nth}");
            let node = app.screen().accessibility(Some(&selector));
            let state = app.screen().accessibility_state(&selector);
            (
                node.expect("a place").expect("a place").name,
                state.expect("a place").selected,
            )
        })
        .collect()
}

fn top(app: &Headless, selector: &str) -> f32 {
    let place = app.screen().layout(selector).expect(selector);
    place.expect(selector).bounds.top().0
}

#[test]
fn the_current_place_says_it_is_selected_and_no_other_does() {
    // behavior: Sidebar.saysCurrent
    let _guard = serial();
    for device in DEVICES {
        let app = mount_on(device, || places(false).into_element());
        let selected: Vec<_> = said(&app)
            .into_iter()
            .map(|(_, selected)| selected)
            .collect();
        assert_eq!(selected, [false, true, false], "{device:?}");
        assert_eq!(app.screen().count("role:navigation[Main]"), Ok(1));
        assert_eq!(app.screen().count("role:header[Library]"), Ok(1));
    }
}

#[test]
fn a_collapsed_sidebar_shows_no_words_and_keeps_the_name_of_each_place() {
    // behavior: Sidebar.keepsNamesCollapsed
    let _guard = serial();
    for device in DEVICES {
        let app = mount_on(device, || places(true).into_element());
        let expected = [("Home", false), ("Saved", true), ("People", false)];
        assert_eq!(
            said(&app),
            expected.map(|(name, selected)| (name.to_owned(), selected)),
            "{device:?}"
        );
        for word in ["Home", "Saved", "12", "Library"] {
            assert!(!app.screen().shows(word), "{word} on {device:?}");
        }
    }
}

#[test]
fn the_places_scroll_between_a_header_and_a_footer_that_stay() {
    // behavior: Sidebar.keepsEdgesInView
    let _guard = serial();
    for device in DEVICES {
        let mut app = mount_on(device, || {
            let items =
                (0..30).map(|index| SidebarItem::new(format!("{index}"), format!("Place {index}")));
            view()
                .h(px(400.0))
                .child(
                    Sidebar::new([SidebarSection::new(items)])
                        .label("Main")
                        .value("0")
                        .header(text("Acme"))
                        .footer(text("Ada"))
                        .h_full(),
                )
                .into_element()
        });
        let edges = |app: &Headless| (top(app, "text:Acme"), top(app, "text:Ada"));
        let (before, first) = (edges(&app), top(&app, "text:Place 0"));
        assert!(before.1 < 400.0, "the footer is in the sidebar, {device:?}");
        app.scroll("text:Place 3", px(200.0)).expect("scroll");
        let moved = first - top(&app, "text:Place 0");
        assert!(moved > 100.0, "the places move by {moved}, {device:?}");
        assert_eq!(edges(&app), before, "{device:?}");
    }
}
