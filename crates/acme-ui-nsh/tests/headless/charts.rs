use acme_ui_nsh::{
    BarList, BarListItem, Chart, ChartSeries, ChartVariant, Tracker, TrackerSegment, TrackerTone,
};

use super::*;

const DEVICES: [Device; 3] = [Device::Desktop, PHONES[0], PHONES[1]];

fn result(variant: ChartVariant) -> Chart {
    Chart::new(
        "Result",
        [
            ChartSeries::new("n", "North", [1800.0, -600.0, 0.0]),
            ChartSeries::new("s", "South", [900.0, f32::NAN, -1100.0]).color_index(4),
        ],
    )
    .variant(variant)
    .categories(["Q1", "Q2", "Q3"])
}

fn at(app: &Headless, selector: &str) -> Bounds<Points> {
    let place = app.screen().layout(selector).expect(selector);
    place.expect(selector).bounds
}

fn middle(at: Bounds<Points>) -> f32 {
    f32::midpoint(at.left().0, at.right().0)
}

#[test]
fn a_category_is_named_under_the_middle_of_its_place() {
    let _guard = serial();
    for device in DEVICES {
        for rtl in [false, true] {
            for variant in [ChartVariant::Bar, ChartVariant::Line, ChartVariant::Area] {
                let app = mount_on(device, move || {
                    set_direction(if rtl { Direction::Rtl } else { Direction::Ltr });
                    view()
                        .direction(if rtl {
                            LayoutDirection::Rtl
                        } else {
                            LayoutDirection::Ltr
                        })
                        .child(result(variant).w(px(330.0)))
                        .into_element()
                });
                // The plot is what the values' labels leave of it, in three equal places.
                let (chart, tick) = (at(&app, "label:Result"), at(&app, "text:2,000"));
                // behavior: Chart.alignsLabels
                let names =
                    ["Q1", "Q2", "Q3"].map(|name| middle(at(&app, &format!("text:{name}"))));
                let step = names[1] - names[0];
                assert!((names[2] - names[1] - step).abs() < 1.0, "{names:?}");
                assert_eq!(step < 0.0, rtl, "the way the page is read");
                let plot = 3.0 * step.abs();
                let left = names[0].min(names[2]) - step.abs() / 2.0;
                if rtl {
                    assert!((left - chart.left().0).abs() < 1.0);
                    assert!(left + plot <= tick.left().0, "clear of the values");
                } else {
                    assert!((left + plot - chart.right().0).abs() < 1.0);
                    assert!(left >= tick.right().0, "clear of the values");
                }
            }
        }
    }
}

#[test]
fn a_chart_that_crosses_zero_has_a_line_there() {
    let _guard = serial();
    let app = mount(|| result(ChartVariant::Bar).into_element());
    let ticks = ["2,000", "1,000", "0", "-1,000", "-2,000"]
        .map(|tick| at(&app, &format!("text:{tick}")).top().0);
    let step = ticks[1] - ticks[0];
    assert!(step > 0.0);
    for pair in ticks.windows(2) {
        assert!(
            (pair[1] - pair[0] - step).abs() <= 1.0,
            "even steps: {ticks:?}"
        );
    }
}

#[test]
fn a_chart_says_every_value_with_its_series_and_category() {
    let _guard = serial();
    for device in DEVICES {
        let app = mount_on(device, || result(ChartVariant::Line).into_element());
        // behavior: Chart.readsValues
        assert_eq!(app.screen().count("role:image[Result]"), Ok(1));
        assert_eq!(
            app.screen().accessibility_description("label:Result"),
            Ok(Some(String::from(
                "Q1: North 1,800, South 900; Q2: North -600, South \u{2013}; Q3: North 0, South -1,100"
            ))),
            "{device:?}"
        );
    }
}

#[test]
fn a_legend_names_what_the_colors_are() {
    let _guard = serial();
    let app = mount(|| result(ChartVariant::Bar).into_element());
    assert!(app.screen().shows("North") && app.screen().shows("South"));
    // A slice is named by its category, or by its number where it has none.
    let app = mount(|| {
        Chart::new("Share", [ChartSeries::new("s", "Share", [3.0, 1.0])])
            .variant(ChartVariant::Pie)
            .categories(["Mobile"])
            .into_element()
    });
    assert!(app.screen().shows("Mobile") && app.screen().shows("2"));
    assert!(!app.screen().shows("Slice 2"));
}

#[test]
fn a_bar_list_is_a_list_and_a_tracker_says_only_what_the_app_said() {
    let _guard = serial();
    let app = mount(|| {
        view()
            .child(BarList::new(
                "Sources",
                [BarListItem::new("a", "Direct", 12_345.5)],
            ))
            .child(Tracker::new(
                "Uptime",
                [
                    TrackerSegment::new("1", TrackerTone::Success).label("Monday: up"),
                    TrackerSegment::new("2", TrackerTone::Danger),
                ],
            ))
            .into_element()
    });
    assert_eq!(app.screen().count("role:list[Sources]"), Ok(1));
    assert!(app.screen().shows("12,345.5"));
    assert_eq!(app.screen().count("role:group[Uptime]"), Ok(1));
    assert_eq!(app.screen().count("label:Monday: up"), Ok(1));
    assert_eq!(
        app.screen().count("label:Outage"),
        Ok(0),
        "no words of its own"
    );
}
