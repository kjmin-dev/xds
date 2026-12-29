//! Drives the parts of a window's layout: the menus over it, the bars across it, what scrolls,
//! what covers it, and the rows that are put in order.

use std::borrow::Cow;
use std::cell::{Cell, RefCell};
use std::io::Cursor;
use std::rc::Rc;

use acme_ui::{
    AppShell, AppShellSizeClass, BarList, BarListItem, Direction, FormWizard, FormWizardStep,
    Lightbox, LightboxItem, Menu, MenuItem, Menubar, MenubarItem, MenubarMenu, ScrollArea,
    ScrollOrientation, Sidebar, SidebarItem, SidebarSection, SizeClass, SortableList,
    SortableListItem, Spoiler, TextField, Toolbar, ToolbarOrientation, Tour, TourStep, button,
    text, tour_target,
};
use gpui_kit::accesskit::{AriaCurrent, Live, Role};
use gpui_kit::component::input::InputState;
use gpui_kit::{
    AnyElement, AnyWindowHandle, App, AppContext as _, AssetSource, Context,
    InteractiveElement as _, IntoElement, Modifiers, ParentElement as _, Pixels, PlatformInput,
    Point, Render, ScrollDelta, ScrollEvent, ScrollHandle, SharedString,
    StatefulInteractiveElement as _, Styled as _, TouchPhase, Window, div, point, px, rgb,
};

use super::{HEIGHT, Harness, WIDTH, all_nodes, focused_label, has_button, middle_of};

type Log<T> = Rc<RefCell<Vec<T>>>;

type Draw = Box<dyn Fn(&mut Window, &mut App) -> AnyElement>;

/// A window that draws what a test gives it. The harness draws every frame anew, so what is
/// drawn can depend on cells the test holds.
struct Stage(Draw);

impl Render for Stage {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        (self.0)(window, cx)
    }
}

pub fn stage<E: IntoElement>(
    harness: &mut Harness,
    draw: impl Fn(&mut Window, &mut App) -> E + 'static,
) -> AnyWindowHandle {
    let (window, _) = harness.open(|_, cx| {
        cx.new(|_| {
            Stage(Box::new(move |window, cx| {
                draw(window, cx).into_any_element()
            }))
        })
    });
    harness.settle(window, 4);
    window
}

/// Where a node is drawn, in points.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Rect {
    pub left: f64,
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
}

pub fn rect(
    harness: &mut Harness,
    window: AnyWindowHandle,
    role: Role,
    label: &str,
) -> Option<Rect> {
    let scale = harness
        .cx
        .update_window(window, |_, window, _| f64::from(window.scale_factor()))
        .expect("window is open");
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .find(|node| node.role() == role && node.label().as_deref() == Some(label))
        .and_then(|node| node.bounding_box())
        .map(|bounds| Rect {
            left: bounds.x0 / scale,
            top: bounds.y0 / scale,
            right: bounds.x1 / scale,
            bottom: bounds.y1 / scale,
        })
}

pub fn drawn(harness: &mut Harness, window: AnyWindowHandle, role: Role, label: &str) -> Rect {
    rect(harness, window, role, label).unwrap_or_else(|| panic!("{label} is drawn"))
}

/// How large the window is: a small display gives it less than it asks for.
fn window_size(harness: &mut Harness, window: AnyWindowHandle) -> (f64, f64) {
    harness
        .cx
        .update_window(window, |_, window, _| {
            let size = window.viewport_size();
            (f64::from(size.width), f64::from(size.height))
        })
        .expect("window is open")
}

/// Goes to the first control of the window.
pub fn enter(harness: &mut Harness, window: AnyWindowHandle) {
    harness
        .cx
        .update_window(window, |_, window, cx| {
            window.blur(cx);
            window.focus_next(cx);
        })
        .expect("window is open");
    harness.settle(window, 2);
}

pub fn focused(harness: &Harness, window: AnyWindowHandle) -> String {
    focused_label(harness, window).unwrap_or_default()
}

/// Presses each key and says what has the focus after it.
pub fn walk(harness: &mut Harness, window: AnyWindowHandle, keys: &[&'static str]) -> Vec<String> {
    keys.iter()
        .map(|key| {
            harness.dispatch_key_press(window, key);
            focused(harness, window)
        })
        .collect()
}

fn wheel(harness: &mut Harness, window: AnyWindowHandle, at: Point<Pixels>, delta: f32) {
    harness.dispatch_input(
        window,
        PlatformInput::Scroll(ScrollEvent {
            position: at,
            delta: ScrollDelta::Pixels(point(px(0.0), px(delta))),
            modifiers: Modifiers::default(),
            touch_phase: TouchPhase::Moved,
            ..ScrollEvent::default()
        }),
    );
    harness.settle(window, 2);
}

pub fn rtl(harness: &mut Harness, on: bool) {
    harness.cx.update(|cx| {
        acme_ui::set_direction(if on { Direction::Rtl } else { Direction::Ltr }, cx);
    });
}

// ---------------------------------------------------------------- menus

fn check_menu_height(harness: &mut Harness) {
    let window = stage(harness, |_, _| {
        let menu = Menu::new("menu", "Branches").trigger(button("trigger", "Branches"));
        div().size_full().child((1..=60).fold(menu, |menu, number| {
            menu.item(MenuItem::new(format!("Branch {number}")))
        }))
    });
    harness.click(window, point(px(20.0), px(10.0)), 1);
    harness.settle(window, 3);
    let menu = drawn(harness, window, Role::Menu, "Branches");
    assert!(
        menu.top >= 0.0 && menu.bottom <= f64::from(HEIGHT),
        "a menu of sixty items stays in the window: {menu:?}"
    );
    assert_eq!(focused(harness, window), "Branch 1");
    harness.dispatch_key_press(window, "end");
    harness.settle(window, 2);
    assert_eq!(focused(harness, window), "Branch 60");
    let last = drawn(harness, window, Role::MenuItem, "Branch 60");
    assert!(
        last.bottom <= menu.bottom && last.top >= menu.top,
        "the last item is scrolled into view: {last:?} in {menu:?}"
    );
    harness.close(window);
}

fn menubar(chosen: &Log<String>) -> Menubar {
    let chosen = chosen.clone();
    Menubar::new(
        "bar",
        "Application",
        [
            MenubarMenu::new(
                "file",
                "File",
                [
                    MenubarItem::new("locked", "Locked").disabled(true),
                    MenubarItem::new("new", "New File").shortcut("cmd-n"),
                    MenubarItem::new("line", "").separator(true),
                    MenubarItem::new("share", "Share").disabled(true),
                    MenubarItem::new("save", "Save"),
                    MenubarItem::new("delete", "Delete").danger(true),
                ],
            ),
            MenubarMenu::new(
                "edit",
                "Edit",
                [
                    MenubarItem::new("undo", "Undo"),
                    MenubarItem::new("redo", "Redo"),
                ],
            ),
            MenubarMenu::new("view", "View", [MenubarItem::new("zoom", "Zoom")]),
        ],
    )
    .on_select(move |id, _, _| chosen.borrow_mut().push(id.to_string()))
}

fn check_menubar(harness: &mut Harness) {
    let chosen = Log::<String>::default();
    let window = {
        let chosen = chosen.clone();
        stage(harness, move |_, _| {
            div()
                .size_full()
                .flex()
                .flex_col()
                .gap(px(8.0))
                .child(button("before", "Before"))
                .child(menubar(&chosen))
                .child(button("after", "After"))
        })
    };
    let opened = |harness: &mut Harness| {
        ["File", "Edit", "View"]
            .into_iter()
            .find(|name| rect(harness, window, Role::Menu, name).is_some())
    };

    // behavior: Menubar.movesAcrossMenus
    // The bar is one stop between the controls before and after it.
    enter(harness, window);
    assert_eq!(
        walk(harness, window, &["tab", "tab", "shift-tab"]),
        ["File", "After", "File"]
    );
    assert_eq!(
        walk(
            harness,
            window,
            &["right", "right", "right", "left", "home", "end"]
        ),
        ["Edit", "View", "File", "View", "File", "View"]
    );
    assert_eq!(opened(harness), None, "the names only take the focus");
    // It comes back to the name it left.
    assert_eq!(
        walk(harness, window, &["left", "tab", "shift-tab"]),
        ["Edit", "After", "Edit"]
    );
    let after = drawn(harness, window, Role::Button, "After");
    for key in ["down", "enter", "space"] {
        assert_eq!(walk(harness, window, &[key]), ["Undo"], "{key} opens");
        assert_eq!(opened(harness), Some("Edit"));
        assert_eq!(walk(harness, window, &["escape"]), ["Edit"]);
        assert_eq!(opened(harness), None);
    }
    harness.dispatch_key_press(window, "down");
    assert_eq!(
        drawn(harness, window, Role::Button, "After"),
        after,
        "an open menu is over the page, not in it"
    );
    let name = drawn(harness, window, Role::MenuItem, "Edit");
    let menu = drawn(harness, window, Role::Menu, "Edit");
    assert!(
        menu.top >= name.bottom && (menu.left - name.left).abs() < 1.0,
        "the menu is under its name: {menu:?} under {name:?}"
    );
    // Its first item cannot be chosen.
    assert_eq!(walk(harness, window, &["left"]), ["New File"]);
    assert_eq!(opened(harness), Some("File"));
    assert_eq!(walk(harness, window, &["left"]), ["Zoom"]);
    assert_eq!(walk(harness, window, &["right"]), ["New File"]);

    // behavior: Menubar.movesWithinMenu
    assert_eq!(
        walk(
            harness,
            window,
            &["down", "down", "down", "up", "home", "end"]
        ),
        ["Save", "Delete", "New File", "Delete", "New File", "Delete"]
    );
    assert_eq!(walk(harness, window, &["s"]), ["Save"]);
    harness.dispatch_key_press(window, "enter");
    assert_eq!(*chosen.borrow(), ["save"]);

    // behavior: Menubar.returnsFocus
    assert_eq!(opened(harness), None);
    assert_eq!(focused(harness, window), "File");
    // Tab closes a menu and goes on from its name.
    assert_eq!(
        walk(harness, window, &["down", "tab"]),
        ["New File", "After"]
    );
    assert_eq!(opened(harness), None);
    assert_eq!(
        walk(harness, window, &["shift-tab", "down", "shift-tab"]),
        ["File", "New File", "Before"]
    );
    assert_eq!(opened(harness), None);

    // By a pointer: a press opens, the next name takes over, and a press outside closes.
    let file = middle_of(harness, window, Role::MenuItem, "File");
    harness.click(window, file, 1);
    harness.settle(window, 2);
    assert_eq!(opened(harness), Some("File"));
    let edit = middle_of(harness, window, Role::MenuItem, "Edit");
    harness.mouse_move(window, edit, false);
    harness.settle(window, 2);
    assert_eq!(opened(harness), Some("Edit"));
    let redo = middle_of(harness, window, Role::MenuItem, "Redo");
    harness.click(window, redo, 1);
    harness.settle(window, 2);
    assert_eq!(*chosen.borrow(), ["save", "redo"]);
    assert_eq!(focused(harness, window), "Edit");
    harness.click(window, edit, 1);
    harness.settle(window, 2);
    assert_eq!(opened(harness), Some("Edit"));
    harness.click(window, point(px(500.0), px(600.0)), 1);
    harness.settle(window, 2);
    assert_eq!(opened(harness), None);
    harness.click(window, edit, 1);
    harness.click(window, edit, 1);
    harness.settle(window, 2);
    assert_eq!(opened(harness), None, "a second press on the name closes");
    // What cannot be chosen does nothing.
    harness.click(window, file, 1);
    harness.settle(window, 2);
    let share = middle_of(harness, window, Role::MenuItem, "Share");
    harness.click(window, share, 1);
    harness.settle(window, 2);
    assert_eq!(chosen.borrow().len(), 2);
    assert_eq!(opened(harness), Some("File"));
    harness.dispatch_key_press(window, "escape");

    rtl(harness, true);
    harness.settle(window, 2);
    assert_eq!(
        walk(harness, window, &["left", "down", "right"]),
        ["Edit", "Undo", "New File"]
    );
    let name = drawn(harness, window, Role::MenuItem, "File");
    let menu = drawn(harness, window, Role::Menu, "File");
    assert!(
        (menu.right - name.right).abs() < 1.0,
        "right to left, the menu ends where its name does: {menu:?} under {name:?}"
    );
    rtl(harness, false);
    harness.close(window);
}

// ---------------------------------------------------------------- toolbar

fn check_toolbar(harness: &mut Harness) {
    let window = {
        stage(harness, |window, cx| {
            let field = window.use_keyed_state("size", cx, |window, cx| {
                InputState::new(window, cx).default_value("12")
            });
            div()
                .size_full()
                .flex()
                .flex_col()
                .items_start()
                .child(button("before", "Before"))
                .child(
                    Toolbar::new("bar", "Formatting")
                        .child(button("bold", "Bold"))
                        .child(button("strike", "Strike").disabled(true))
                        .child(button("italic", "Italic"))
                        .child(div().w(px(80.0)).child(TextField::new("Size", &field)))
                        .child(button("code", "Code")),
                )
                .child(button("after", "After"))
        })
    };

    // behavior: Toolbar.hasOneTabStop
    enter(harness, window);
    assert_eq!(
        walk(harness, window, &["tab", "tab", "shift-tab"]),
        ["Bold", "After", "Bold"]
    );
    assert_eq!(
        walk(
            harness,
            window,
            &["right", "tab", "shift-tab", "shift-tab", "tab"]
        ),
        ["Italic", "After", "Italic", "Before", "Italic"]
    );

    // behavior: Toolbar.movesWithArrows
    assert_eq!(
        walk(harness, window, &["left", "left", "home", "end"]),
        ["Bold", "Code", "Bold", "Code"]
    );
    assert_eq!(walk(harness, window, &["up", "down"]), ["Code", "Code"]);
    // A field has uses of its own for the arrows until its caret is at an end. Tab still leaves.
    assert_eq!(
        walk(
            harness,
            window,
            &["left", "home", "right", "right", "left", "tab"]
        ),
        ["Size", "Size", "Size", "Size", "Size", "After"]
    );
    assert_eq!(
        walk(harness, window, &["shift-tab", "home", "left"]),
        ["Size", "Size", "Italic"]
    );
    harness.close(window);

    rtl(harness, true);
    let window = stage(harness, |_, _| {
        Toolbar::new("bar", "Formatting")
            .child(button("bold", "Bold"))
            .child(button("italic", "Italic"))
            .child(button("code", "Code"))
    });
    enter(harness, window);
    assert_eq!(
        walk(harness, window, &["left", "left", "right"]),
        ["Italic", "Code", "Italic"]
    );
    rtl(harness, false);
    harness.close(window);

    let window = stage(harness, |_, _| {
        Toolbar::new("bar", "Formatting")
            .orientation(ToolbarOrientation::Vertical)
            .child(button("bold", "Bold"))
            .child(button("italic", "Italic"))
    });
    enter(harness, window);
    assert_eq!(
        walk(harness, window, &["right", "down", "up"]),
        ["Bold", "Italic", "Bold"]
    );
    harness.close(window);
}

// ---------------------------------------------------------------- scroll area

/// The color of the window at a point.
fn pixel(harness: &mut Harness, window: AnyWindowHandle, x: f64, y: f64) -> [u8; 3] {
    let scale = harness
        .cx
        .update_window(window, |_, window, _| f64::from(window.scale_factor()))
        .expect("window is open");
    let image = harness
        .cx
        .capture_screenshot(window)
        .expect("the window is drawn");
    let color = image.get_pixel((x * scale) as u32, (y * scale) as u32);
    [color[0], color[1], color[2]]
}

fn check_scroll_area(harness: &mut Harness) {
    // behavior: ScrollArea.fadesOverflow
    const RED: [u8; 3] = [255, 0, 0];
    let fades = Rc::new(Cell::new(true));
    let window = {
        let fades = fades.clone();
        stage(harness, move |_, _| {
            div()
                .size_full()
                .flex()
                .flex_col()
                .items_start()
                .child(
                    ScrollArea::new("down", "Notes")
                        .fade_edges(fades.get())
                        .max_height(200.0)
                        .w(px(300.0))
                        .child(div().h(px(600.0)).bg(rgb(0xff_0000))),
                )
                .child(
                    ScrollArea::new("across", "Branches")
                        .orientation(ScrollOrientation::Horizontal)
                        .fade_edges(true)
                        .w(px(300.0))
                        .child(div().h(px(100.0)).w(px(900.0)).bg(rgb(0xff_0000))),
                )
        })
    };
    let area = drawn(harness, window, Role::Region, "Notes");
    // Inside the padding at either end of the content.
    let ends = |harness: &mut Harness| {
        let start = pixel(harness, window, area.left + 100.0, area.top + 16.0);
        let end = pixel(harness, window, area.left + 100.0, area.bottom - 16.0);
        (start == RED, end == RED)
    };
    assert_eq!(
        ends(harness),
        (true, false),
        "at its start, only its end fades"
    );
    let inside = point(px(100.0), px(100.0));
    wheel(harness, window, inside, -200.0);
    assert_eq!(ends(harness), (false, false), "in its middle, both fade");
    wheel(harness, window, inside, -2000.0);
    assert_eq!(
        ends(harness),
        (false, true),
        "at its end, only its start fades"
    );
    fades.set(false);
    wheel(harness, window, inside, 200.0);
    assert_eq!(ends(harness), (true, true), "without fades, none");
    fades.set(true);

    // The keys scroll the area that has the focus.
    enter(harness, window);
    assert_eq!(focused(harness, window), "Notes");
    harness.dispatch_key(window, "home");
    assert_eq!(ends(harness), (true, false));
    harness.dispatch_key(window, "pagedown");
    assert_eq!(ends(harness), (false, false));
    harness.dispatch_key(window, "end");
    assert_eq!(ends(harness), (false, true));

    let across = drawn(harness, window, Role::Region, "Branches");
    let sides = |harness: &mut Harness| {
        let left = pixel(harness, window, across.left + 16.0, across.top + 50.0);
        let right = pixel(harness, window, across.right - 16.0, across.top + 50.0);
        (left == RED, right == RED)
    };
    assert_eq!(sides(harness), (true, false));
    harness.dispatch_key(window, "tab");
    assert_eq!(focused(harness, window), "Branches");
    harness.dispatch_key(window, "right");
    assert_eq!(sides(harness), (false, false));
    harness.dispatch_key(window, "end");
    assert_eq!(sides(harness), (false, true));
    harness.close(window);

    // Right to left, the content starts at its right end.
    rtl(harness, true);
    let window = stage(harness, |_, _| {
        ScrollArea::new("across", "Branches")
            .orientation(ScrollOrientation::Horizontal)
            .fade_edges(true)
            .w(px(300.0))
            .child(div().h(px(100.0)).w(px(900.0)).bg(rgb(0xff_0000)))
    });
    let left = pixel(harness, window, 16.0, 50.0) == RED;
    let right = pixel(harness, window, 300.0 - 16.0, 50.0) == RED;
    assert_eq!((left, right), (false, true));
    rtl(harness, false);
    harness.close(window);
}

// ---------------------------------------------------------------- lightbox

fn check_lightbox(harness: &mut Harness) {
    let open = Rc::new(Cell::new(false));
    let index = Rc::new(Cell::new(0));
    let page = ScrollHandle::new();
    let window = {
        let (open, index, page) = (open.clone(), index.clone(), page.clone());
        stage(harness, move |_, _| {
            let show = open.clone();
            let (closed, moved) = (open.clone(), index.clone());
            div()
                .id("page")
                .size_full()
                .overflow_y_scroll()
                .track_scroll(&page)
                .child(button("open", "Open").on_click(move |_, _, _| show.set(true)))
                .child(div().h(px(3000.0)))
                .child(
                    Lightbox::new(
                        "box",
                        open.get(),
                        [
                            LightboxItem::new("a", "First").caption("The first one"),
                            LightboxItem::new("b", "Second"),
                            LightboxItem::new("c", "Third"),
                        ],
                    )
                    .index(index.get())
                    .on_index_change(move |to, _, _| moved.set(to))
                    .on_open_change(move |open, _, _| closed.set(open)),
                )
        })
    };

    // behavior: Lightbox.trapsFocus
    enter(harness, window);
    harness.dispatch_key_press(window, "enter");
    harness.settle(window, 2);
    assert!(open.get());
    // The viewer itself, named by its picture.
    assert_eq!(focused(harness, window), "First");
    assert_eq!(
        walk(harness, window, &["tab", "tab", "tab", "shift-tab"]),
        ["Close", "Next slide", "Close", "Next slide"],
        "the focus stays in the viewer"
    );
    wheel(harness, window, point(px(4.0), px(400.0)), -300.0);
    wheel(harness, window, point(px(400.0), px(400.0)), -300.0);
    assert_eq!(page.offset().y, px(0.0), "the page behind does not scroll");
    let viewer = drawn(harness, window, Role::Dialog, "First");
    let (width, height) = window_size(harness, window);
    assert!(
        viewer.right >= width && viewer.bottom >= height,
        "the viewer covers the window: {} x {} of {width} x {height}",
        viewer.right,
        viewer.bottom
    );

    // behavior: Lightbox.navigates
    // The control that led to the last item is disabled there, and the keys still work.
    harness.dispatch_key_press(window, "enter");
    assert_eq!(index.get(), 1);
    harness.dispatch_key_press(window, "enter");
    assert_eq!(index.get(), 2);
    assert_eq!(focused(harness, window), "Third");
    harness.dispatch_key_press(window, "right");
    assert_eq!(index.get(), 2, "it stops at its end");
    harness.dispatch_key_press(window, "left");
    harness.dispatch_key_press(window, "left");
    harness.dispatch_key_press(window, "left");
    assert_eq!(index.get(), 0, "and at its start");
    let next = middle_of(harness, window, Role::Button, "Next slide");
    harness.click(window, next, 1);
    assert_eq!(index.get(), 1);
    rtl(harness, true);
    harness.settle(window, 1);
    harness.dispatch_key_press(window, "left");
    assert_eq!(index.get(), 2, "right to left, the left arrow goes on");
    rtl(harness, false);

    harness.dispatch_key_press(window, "escape");
    harness.settle(window, 2);
    assert!(!open.get());
    assert_eq!(focused(harness, window), "Open");
    harness.close(window);
}

const BANDS: &str = "test/bands.png";
/// The bands of [`BANDS`] from the left, an eighth, three, three and an eighth of its width.
const COLORS: [[u8; 3]; 4] = [[0, 255, 0], [255, 0, 0], [0, 0, 255], [255, 255, 0]];

/// The app's assets, with a picture among them that is made here.
pub struct Pictures;

impl AssetSource for Pictures {
    fn load(&self, path: &str) -> gpui_kit::Result<Option<Cow<'static, [u8]>>> {
        if path != BANDS {
            return gpui_kit::assets::Assets.load(path);
        }
        let picture = image::RgbaImage::from_fn(800, 400, |x, _| {
            let band = [100, 400, 700, 800].iter().position(|&end| x < end);
            let [red, green, blue] = COLORS[band.unwrap_or_default()];
            image::Rgba([red, green, blue, 255])
        });
        let mut bytes = Cursor::new(Vec::new());
        picture.write_to(&mut bytes, image::ImageFormat::Png)?;
        Ok(Some(bytes.into_inner().into()))
    }

    fn list(&self, path: &str) -> gpui_kit::Result<Vec<SharedString>> {
        gpui_kit::assets::Assets.list(path)
    }
}

fn check_lightbox_zoom(harness: &mut Harness) {
    let index = Rc::new(Cell::new(0));
    let window = {
        let index = index.clone();
        stage(harness, move |_, _| {
            let moved = index.clone();
            Lightbox::new(
                "box",
                true,
                [
                    LightboxItem::new("bands", "Bands").src(BANDS),
                    LightboxItem::new("none", "None"),
                ],
            )
            .index(index.get())
            .on_index_change(move |to, _, _| moved.set(to))
        })
    };
    harness.settle(window, 4);
    // Where the image is drawn before it is zoomed is the stage.
    let stage = drawn(harness, window, Role::Image, "Bands");
    let across = |harness: &mut Harness| {
        let middle = f64::midpoint(stage.top, stage.bottom);
        let near = |color: [u8; 3]| {
            COLORS
                .iter()
                .position(|band| (0..3).all(|part| band[part].abs_diff(color[part]) < 40))
        };
        [0.04, 0.3, 0.7, 0.96].map(|part| {
            let x = stage.left + (stage.right - stage.left) * part;
            near(pixel(harness, window, x, middle))
        })
    };
    let whole = [Some(0), Some(1), Some(2), Some(3)];
    assert_eq!(across(harness), whole, "all of the image is in the stage");
    let above = |harness: &mut Harness| {
        let x = f64::midpoint(stage.left, stage.right) - 40.0;
        COLORS.contains(&pixel(harness, window, x, stage.top + 20.0))
    };
    assert!(!above(harness), "a wide image leaves room over it");

    let zoom = middle_of(harness, window, Role::Button, "Zoom");
    harness.click(window, zoom, 1);
    harness.settle(window, 4);
    assert_eq!(
        across(harness),
        [Some(1), Some(1), Some(2), Some(2)],
        "twice as large, from its middle"
    );
    assert!(above(harness));
    let mut pan = |x: f32| {
        harness.dispatch_input(
            window,
            PlatformInput::Scroll(ScrollEvent {
                position: point(px(480.0), px(400.0)),
                delta: ScrollDelta::Pixels(point(px(x), px(0.0))),
                ..ScrollEvent::default()
            }),
        );
        harness.settle(window, 2);
        across(harness)
    };
    assert_eq!(pan(2000.0)[0], Some(0), "its start can be reached");
    assert_eq!(pan(-4000.0)[3], Some(3), "and its end");

    // By the keys too, which turn to the other item only when the image is not zoomed.
    let mut press = |key: &'static str, times: usize| {
        for _ in 0..times {
            harness.dispatch_key_press(window, key);
        }
        (across(harness), above(harness))
    };
    assert_eq!(press("left", 60).0[0], Some(0));
    assert_eq!(press("right", 60).0[3], Some(3));
    let (bands, covered) = press("left", 5);
    assert_eq!(bands[3], Some(2), "it stops at the end");
    assert!(covered);
    assert!(
        !press("up", 60).1,
        "the room over the image comes into view"
    );
    assert!(press("down", 60).1, "and goes out of it again");
    assert_eq!(index.get(), 0);

    harness.click(window, zoom, 1);
    harness.settle(window, 2);
    assert_eq!(across(harness), whole);
    // Another item has nothing to zoom into.
    harness.dispatch_key_press(window, "right");
    assert_eq!(index.get(), 1);
    assert!(!has_button(harness, window, "Zoom"));
    harness.close(window);
}

// ---------------------------------------------------------------- tour

fn check_tour(harness: &mut Harness) {
    let open = Rc::new(Cell::new(false));
    let step = Rc::new(Cell::new(0));
    let done = Rc::new(Cell::new(0));
    let page = ScrollHandle::new();
    let window = {
        let (open, step, done, page) = (open.clone(), step.clone(), done.clone(), page.clone());
        stage(harness, move |_, _| {
            let show = open.clone();
            let (closed, moved, done) = (open.clone(), step.clone(), done.clone());
            div()
                .id("page")
                .size_full()
                .overflow_y_scroll()
                .track_scroll(&page)
                .child(button("open", "Open").on_click(move |_, _, _| show.set(true)))
                .child(tour_target(
                    "near",
                    div().w(px(200.0)).child(button("near", "Near")),
                ))
                .child(div().h(px(2000.0)))
                .child(
                    ScrollArea::new("area", "Area")
                        .max_height(200.0)
                        .child(div().h(px(900.0)))
                        .child(
                            tour_target("far", div().w(px(200.0)).child(button("far", "Far")))
                                .scrolled_by(&page),
                        )
                        .child(div().h(px(900.0))),
                )
                .child(
                    Tour::new(
                        "tour",
                        open.get(),
                        [
                            TourStep::new("near", "Near title", "About the near one")
                                .target("near"),
                            TourStep::new("far", "Far title", "About the far one").target("far"),
                            TourStep::new("gone", "Gone title", "About nothing").target("gone"),
                        ],
                    )
                    .current_step(step.get())
                    .on_step_change(move |to, _, _| moved.set(to))
                    .on_open_change(move |open, _, _| closed.set(open))
                    .on_complete(move |_, _| done.set(done.get() + 1)),
                )
        })
    };

    // The card, from its title down to its buttons.
    let card = |harness: &mut Harness, title: &str, forward: &str| {
        let heading = drawn(harness, window, Role::Heading, title);
        let skip = drawn(harness, window, Role::Button, "Skip");
        let forward = drawn(harness, window, Role::Button, forward);
        Rect {
            left: heading.left,
            top: heading.top,
            right: forward.right,
            bottom: skip.bottom,
        }
    };
    let inside = |part: Rect| {
        part.left >= 0.0
            && part.top >= 0.0
            && part.right <= f64::from(WIDTH)
            && part.bottom <= f64::from(HEIGHT)
    };

    // behavior: Tour.movesFocus
    enter(harness, window);
    // At the top of the part, away from the shadow of the card under it.
    let near = drawn(harness, window, Role::Button, "Near");
    let spot = (near.left + 40.0, near.top + 2.0);
    let beside = (near.left + 40.0, near.top - 20.0);
    let before = [spot, beside].map(|(x, y)| pixel(harness, window, x, y));
    harness.dispatch_key_press(window, "enter");
    harness.settle(window, 4);
    let after = [spot, beside].map(|(x, y)| pixel(harness, window, x, y));
    let changed = |index: usize| {
        let (before, after): ([u8; 3], [u8; 3]) = (before[index], after[index]);
        (0..3).any(|channel| before[channel].abs_diff(after[channel]) > 3)
    };
    assert_eq!(
        (changed(0), changed(1)),
        (false, true),
        "the window is dimmed but for the part: {before:?} and {after:?}"
    );
    assert_eq!(focused(harness, window), "Near title");
    assert_eq!(
        walk(harness, window, &["tab", "tab", "tab"]),
        ["Skip", "Next", "Skip"],
        "the focus stays in the card"
    );

    // behavior: Tour.pointsAtTarget
    let near = drawn(harness, window, Role::Button, "Near");
    let at = card(harness, "Near title", "Next");
    assert!(inside(at) && at.top >= near.bottom, "{at:?} under {near:?}");

    harness.dispatch_key_press(window, "shift-tab");
    harness.dispatch_key_press(window, "enter");
    harness.settle(window, 6);
    assert_eq!(step.get(), 1);
    assert_eq!(
        focused(harness, window),
        "Far title",
        "each step takes the focus"
    );
    let far = drawn(harness, window, Role::Button, "Far");
    assert!(inside(far), "the part is scrolled into view: {far:?}");
    let area = drawn(harness, window, Role::Region, "Area");
    assert!(
        far.top >= area.top && far.bottom <= area.bottom,
        "in the area that holds it too: {far:?} in {area:?}"
    );
    let at = card(harness, "Far title", "Next");
    assert!(
        inside(at) && (at.top >= far.bottom || at.bottom <= far.top),
        "beside the part, in the window: {at:?} and {far:?}"
    );
    // The card stays with the part.
    page.set_offset(page.offset() + point(px(0.0), px(40.0)));
    harness.settle(window, 4);
    let moved = drawn(harness, window, Role::Button, "Far");
    assert!((moved.top - far.top - 40.0).abs() < 1.0);
    let followed = card(harness, "Far title", "Next");
    assert!(
        (followed.top - at.top - 40.0).abs() < 1.0,
        "{followed:?} follows from {at:?}"
    );

    let tree = harness.tree(window);
    assert!(
        all_nodes(&tree)
            .iter()
            .any(|node| node.role() == Role::Status
                && node.label().as_deref() == Some("Step 2 of 3")
                && node.live() == Live::Polite),
        "the progress is said"
    );
    drop(tree);

    // Without a part of that name, the card is in the middle.
    let next = middle_of(harness, window, Role::Button, "Next");
    harness.click(window, next, 1);
    harness.settle(window, 4);
    let at = card(harness, "Gone title", "Finish");
    let middle = (
        f64::midpoint(at.left, at.right),
        f64::midpoint(at.top, at.bottom),
    );
    let (width, height) = window_size(harness, window);
    assert!(
        (middle.0 - width / 2.0).abs() < 8.0 && (middle.1 - height / 2.0).abs() < 8.0,
        "{middle:?}"
    );
    // A press beside the card does not end the tour.
    harness.click(window, point(px(5.0), px(5.0)), 1);
    assert!(open.get());
    harness.dispatch_key_press(window, "escape");
    harness.settle(window, 2);
    assert!(!open.get());
    assert_eq!(done.get(), 0);
    assert_eq!(focused(harness, window), "Open");

    open.set(true);
    harness.settle(window, 4);
    let finish = middle_of(harness, window, Role::Button, "Finish");
    harness.click(window, finish, 1);
    harness.settle(window, 2);
    assert_eq!((open.get(), done.get()), (false, 1));
    harness.close(window);
}

// ---------------------------------------------------------------- app shell

fn check_app_shell(harness: &mut Harness) {
    struct Model {
        width: Cell<f32>,
        given: Cell<AppShellSizeClass>,
        tab_bar: Cell<bool>,
        drawer: Cell<bool>,
        told: RefCell<Vec<SizeClass>>,
    }
    let model = Rc::new(Model {
        width: Cell::new(900.0),
        given: Cell::new(AppShellSizeClass::Auto),
        tab_bar: Cell::new(true),
        drawer: Cell::new(false),
        told: RefCell::default(),
    });
    let window = {
        let model = model.clone();
        stage(harness, move |_, _| {
            let (told, closed, opened) = (model.clone(), model.clone(), model.clone());
            let mut shell = AppShell::new("shell")
                .title("Workspace")
                .w(px(model.width.get()))
                .h(px(500.0))
                .size_class(model.given.get())
                .on_size_class_change(move |class, _, _| told.told.borrow_mut().push(class))
                .sidebar(button("sidebar", "Sidebar"))
                .navigation_rail(button("rail", "Rail"))
                .drawer_open(model.drawer.get())
                .on_drawer_open_change(move |open, _, _| closed.drawer.set(open))
                .child(button("open", "Open").on_click(move |_, _, _| opened.drawer.set(true)))
                .child(
                    ScrollArea::new("content", "Content")
                        .max_height(100.0)
                        .child(button("top", "Top"))
                        .child(div().h(px(600.0))),
                );
            if model.tab_bar.get() {
                shell = shell.tab_bar(button("tabs", "Tabs"));
            }
            shell
        })
    };
    let shown = |harness: &Harness| {
        ["Sidebar", "Rail", "Tabs"]
            .into_iter()
            .filter(|name| has_button(harness, window, name))
            .collect::<Vec<_>>()
    };

    // behavior: AppShell.adaptsToWidth
    assert_eq!(shown(harness), ["Sidebar"]);
    let tree = harness.tree(window);
    for (role, name) in [
        (Role::Banner, None),
        (Role::Navigation, Some("Navigation")),
        (Role::Main, None),
        (Role::Heading, Some("Workspace")),
    ] {
        assert!(
            all_nodes(&tree)
                .iter()
                .any(|node| node.role() == role && node.label().as_deref() == name),
            "the shell has its {role:?}"
        );
    }
    drop(tree);
    wheel(harness, window, point(px(500.0), px(150.0)), -60.0);
    let scrolled = drawn(harness, window, Role::Button, "Top").top
        - drawn(harness, window, Role::Region, "Content").top;
    // The window is as wide as before: it is the shell's own width that counts.
    model.width.set(700.0);
    harness.settle(window, 4);
    assert_eq!(shown(harness), ["Rail"]);
    model.width.set(500.0);
    harness.settle(window, 4);
    assert_eq!(shown(harness), ["Tabs"]);
    let still = drawn(harness, window, Role::Button, "Top").top
        - drawn(harness, window, Role::Region, "Content").top;
    assert!(
        (scrolled - still).abs() < 1.0 && scrolled < -40.0,
        "the content keeps its state: {scrolled} and {still}"
    );
    assert_eq!(
        *model.told.borrow(),
        [SizeClass::Expanded, SizeClass::Medium, SizeClass::Compact]
    );
    model.given.set(AppShellSizeClass::Expanded);
    harness.settle(window, 4);
    assert_eq!(shown(harness), ["Sidebar"], "the app's size class wins");
    model.given.set(AppShellSizeClass::Auto);
    harness.settle(window, 4);

    // behavior: AppShell.drawerIsModal
    // With a tab bar the sidebar has no other way in, and no drawer is made of it.
    model.drawer.set(true);
    harness.settle(window, 4);
    assert_eq!(rect(harness, window, Role::Dialog, "Navigation"), None);
    model.drawer.set(false);
    model.tab_bar.set(false);
    harness.settle(window, 4);
    assert_eq!(shown(harness), [""; 0]);
    enter(harness, window);
    assert_eq!(focused(harness, window), "Open");
    harness.dispatch_key_press(window, "enter");
    harness.settle(window, 4);
    assert_eq!(focused(harness, window), "Navigation");
    assert_eq!(
        walk(harness, window, &["tab", "tab", "tab"]),
        ["Close", "Sidebar", "Close"]
    );
    harness.dispatch_key_press(window, "escape");
    harness.settle(window, 2);
    assert!(!model.drawer.get());
    assert_eq!(focused(harness, window), "Open");
    harness.dispatch_key_press(window, "enter");
    harness.settle(window, 4);
    assert!(model.drawer.get());
    harness.click(window, point(px(900.0), px(400.0)), 1);
    harness.settle(window, 2);
    assert!(!model.drawer.get(), "a press outside closes it");
    assert_eq!(focused(harness, window), "Open");
    harness.close(window);
}

// ---------------------------------------------------------------- sidebar

fn check_sidebar(harness: &mut Harness) {
    let collapsed = Rc::new(Cell::new(false));
    let window = {
        let collapsed = collapsed.clone();
        stage(harness, move |_, _| {
            let places = (0..30).map(|index| {
                SidebarItem::new(
                    format!("{index}"),
                    format!("Place {index}"),
                    acme_tokens::Icon::House,
                )
            });
            div().h(px(400.0)).child(
                Sidebar::new("places", "Places", [SidebarSection::new(places)])
                    .value("1")
                    .collapsed(collapsed.get())
                    .header(button("header", "Header"))
                    .footer(button("footer", "Footer")),
            )
        })
    };
    // behavior: Sidebar.keepsNamesCollapsed
    for rail in [false, true] {
        collapsed.set(rail);
        harness.settle(window, 4);
        let tree = harness.tree(window);
        let named: Vec<_> = all_nodes(&tree)
            .into_iter()
            .filter(|node| node.role() == Role::Button)
            .filter_map(|node| Some((node.label()?, node.data().aria_current())))
            .filter(|(name, _)| name.starts_with("Place "))
            .collect();
        assert_eq!(
            named.len(),
            30,
            "each place has its name, collapsed: {rail}"
        );
        // behavior: Sidebar.saysCurrent
        let current: Vec<_> = named
            .iter()
            .filter(|(_, current)| current.is_some())
            .map(|(name, current)| (name.as_str(), *current))
            .collect();
        assert_eq!(current, [("Place 1", Some(AriaCurrent::Page))]);
    }
    collapsed.set(false);
    harness.settle(window, 4);

    // behavior: Sidebar.keepsEdgesInView
    let edges = |harness: &mut Harness| {
        ["Header", "Footer"].map(|name| drawn(harness, window, Role::Button, name))
    };
    let before = edges(harness);
    assert!(before[1].bottom <= 400.0, "the footer is in the sidebar");
    let first = drawn(harness, window, Role::Button, "Place 0").top;
    wheel(harness, window, point(px(100.0), px(200.0)), -80.0);
    let moved = first - drawn(harness, window, Role::Button, "Place 0").top;
    assert!(moved > 40.0, "the places scroll: {moved}");
    assert_eq!(edges(harness), before);
    harness.close(window);
}

// ---------------------------------------------------------------- form wizard

fn check_form_wizard(harness: &mut Harness) {
    let step = Rc::new(Cell::new(0));
    let done = Rc::new(Cell::new(false));
    let window = {
        let (step, done) = (step.clone(), done.clone());
        stage(harness, move |_, _| {
            let (moved, done) = (step.clone(), done.clone());
            FormWizard::new(
                "wizard",
                "Setup",
                [
                    FormWizardStep::new("a", "Basics").description("Name it."),
                    FormWizardStep::new("b", "Review").optional(true),
                ],
                step.get(),
            )
            .on_step_change(move |to, _, _| moved.set(to))
            .on_complete(move |_, _| done.set(true))
        })
    };
    let steps = |harness: &Harness| {
        let tree = harness.tree(window);
        all_nodes(&tree)
            .iter()
            .filter(|node| node.role() == Role::ListItem)
            .map(|node| {
                let current = node.data().aria_current() == Some(AriaCurrent::Step);
                (node.label().unwrap_or_default(), current)
            })
            .collect::<Vec<_>>()
    };
    let progress = |harness: &Harness| {
        let tree = harness.tree(window);
        all_nodes(&tree)
            .iter()
            .find(|node| node.role() == Role::Status && node.live() == Live::Polite)
            .and_then(|node| node.label())
    };
    assert_eq!(
        steps(harness),
        [
            ("Basics".to_owned(), true),
            ("Review, Optional".to_owned(), false)
        ]
    );
    assert_eq!(progress(harness).as_deref(), Some("Step 1 of 2"));
    enter(harness, window);
    assert_eq!(focused(harness, window), "Next");
    // The same button finishes, and keeps the focus.
    harness.dispatch_key_press(window, "enter");
    assert_eq!(step.get(), 1);
    assert_eq!(focused(harness, window), "Complete");
    assert_eq!(progress(harness).as_deref(), Some("Step 2 of 2"));
    assert_eq!(
        steps(harness),
        [
            ("Basics, Completed".to_owned(), false),
            ("Review, Optional".to_owned(), true)
        ]
    );
    // Back at the start its button is disabled, and the one beside it has the focus.
    harness.dispatch_key_press(window, "shift-tab");
    assert_eq!(focused(harness, window), "Back");
    harness.dispatch_key_press(window, "enter");
    assert_eq!(step.get(), 0);
    assert_eq!(focused(harness, window), "Next");
    harness.dispatch_key_press(window, "enter");
    harness.dispatch_key_press(window, "enter");
    assert!(done.get());
    harness.close(window);
}

// ---------------------------------------------------------------- sortable list

fn check_sortable_list(harness: &mut Harness) {
    let order: Rc<RefCell<Vec<SharedString>>> = Rc::new(RefCell::new(
        ["a", "b", "locked", "c", "d"]
            .map(SharedString::from)
            .into(),
    ));
    let reports = Log::<Vec<SharedString>>::default();
    let window = {
        let (order, reports) = (order.clone(), reports.clone());
        stage(harness, move |_, _| {
            let items = order
                .borrow()
                .iter()
                .map(|id| {
                    SortableListItem::new(id.clone(), format!("Row {id}"))
                        .disabled(id.as_ref() == "locked")
                })
                .collect::<Vec<_>>();
            let (order, reports) = (order.clone(), reports.clone());
            div()
                .w(px(400.0))
                .child(ScrollArea::new("area", "Area").max_height(260.0).child(
                    SortableList::new("list", "Order", items).on_reorder(move |ids, _, _| {
                        reports.borrow_mut().push(ids.to_vec());
                        *order.borrow_mut() = ids.to_vec();
                    }),
                ))
        })
    };
    let ids = |order: &Rc<RefCell<Vec<SharedString>>>| {
        order
            .borrow()
            .iter()
            .map(ToString::to_string)
            .collect::<Vec<_>>()
            .join(" ")
    };
    // The middle of a row, at its handle.
    let handle = |harness: &mut Harness, row: &str| {
        let up = drawn(
            harness,
            window,
            Role::Button,
            &format!("Move up: Row {row}"),
        );
        point(px(40.0), px(f64::midpoint(up.top, up.bottom) as f32))
    };
    let label_top = |harness: &mut Harness, row: &str| {
        drawn(harness, window, Role::Label, &format!("Row {row}")).top
    };

    // behavior: SortableList.dragsToReorder
    let (a, b) = (handle(harness, "a"), handle(harness, "b"));
    let (a_top, b_top) = (label_top(harness, "a"), label_top(harness, "b"));
    harness.mouse_down(window, a);
    harness.mouse_move(window, point(b.x, b.y - px(10.0)), true);
    harness.mouse_move(window, b, true);
    harness.settle(window, 2);
    assert!(
        (label_top(harness, "a") - b_top).abs() < 1.0,
        "the row follows"
    );
    assert!(
        (label_top(harness, "b") - a_top).abs() < 1.0,
        "the other makes room"
    );
    assert!(
        reports.borrow().is_empty(),
        "nothing is said during the drag"
    );
    harness.mouse_up(window, b);
    harness.settle(window, 2);
    assert_eq!(ids(&order), "b a locked c d");
    assert_eq!(reports.borrow().len(), 1);
    assert!((label_top(harness, "a") - b_top).abs() < 1.0);

    // Escape puts it back.
    let a = handle(harness, "b");
    harness.mouse_down(window, a);
    harness.mouse_move(window, b, true);
    harness.dispatch_key(window, "escape");
    harness.mouse_move(window, point(b.x, b.y + px(60.0)), true);
    harness.mouse_up(window, b);
    harness.settle(window, 2);
    assert_eq!(ids(&order), "b a locked c d");
    assert_eq!(reports.borrow().len(), 1);
    assert!((label_top(harness, "b") - a_top).abs() < 1.0);

    // A disabled row does not move, and the others go round it.
    let locked = handle(harness, "locked");
    harness.mouse_down(window, locked);
    harness.mouse_move(window, b, true);
    harness.mouse_up(window, b);
    assert_eq!(reports.borrow().len(), 1);
    let (from, to) = (handle(harness, "c"), handle(harness, "a"));
    harness.mouse_down(window, from);
    harness.mouse_move(window, to, true);
    harness.mouse_up(window, to);
    harness.settle(window, 2);
    assert_eq!(ids(&order), "b c locked a d");

    // At the edge of the area the list goes on under the row.
    let from = handle(harness, "b");
    harness.mouse_down(window, from);
    harness.mouse_move(window, point(from.x, px(255.0)), true);
    harness.settle(window, 30);
    harness.mouse_up(window, point(from.x, px(255.0)));
    harness.settle(window, 2);
    assert_eq!(ids(&order), "c a locked d b");
    wheel(harness, window, point(px(100.0), px(100.0)), 2000.0);

    // behavior: SortableList.movesWithButtons
    enter(harness, window);
    assert_eq!(
        walk(harness, window, &["tab", "tab", "tab"]),
        ["Move down: Row c", "Move up: Row a", "Move down: Row a"]
    );
    harness.dispatch_key_press(window, "enter");
    harness.settle(window, 2);
    assert_eq!(
        ids(&order),
        "c d locked a b",
        "past the row that keeps its place"
    );
    assert_eq!(focused(harness, window), "Move down: Row a");
    harness.dispatch_key_press(window, "enter");
    harness.settle(window, 2);
    assert_eq!(ids(&order), "c d locked b a");
    assert_eq!(
        focused(harness, window),
        "Move up: Row a",
        "at the end only the other button is left"
    );
    harness.close(window);
}

/// A list much longer than the area it is in: a row held at the edge gets to its end.
fn check_sorting_scrolls(harness: &mut Harness) {
    let last = Rc::new(RefCell::new(None::<SharedString>));
    let window = {
        let last = last.clone();
        stage(harness, move |_, _| {
            let last = last.clone();
            let items = (1..=12)
                .map(|row| SortableListItem::new(row.to_string(), format!("Row {row}")))
                .collect::<Vec<_>>();
            ScrollArea::new("area", "Area").max_height(200.0).child(
                SortableList::new("list", "Order", items)
                    .on_reorder(move |ids, _, _| *last.borrow_mut() = ids.last().cloned()),
            )
        })
    };
    let up = drawn(harness, window, Role::Button, "Move up: Row 1");
    let from = point(px(40.0), px(f64::midpoint(up.top, up.bottom) as f32));
    let edge = point(from.x, px(196.0));
    harness.mouse_down(window, from);
    harness.mouse_move(window, edge, true);
    harness.settle(window, 60);
    harness.mouse_up(window, edge);
    assert_eq!(last.borrow().as_deref(), Some("1"));
    harness.close(window);
}

fn check_spoiler(harness: &mut Harness) {
    let window = stage(harness, |_, _| {
        let lines = (1..=6).map(|line| text(format!("Line {line}")));
        Spoiler::new("spoiler", "Details")
            .max_lines(2)
            .children(lines)
    });
    let height = |harness: &mut Harness| {
        let part = drawn(harness, window, Role::Region, "Details");
        part.bottom - part.top
    };
    let line = drawn(harness, window, Role::Label, "Line 1");
    let line = line.bottom - line.top;
    let toggle = drawn(harness, window, Role::Button, "Show more");
    let first = drawn(harness, window, Role::Region, "Details").top;
    assert!(
        toggle.top - first >= line * 2.0 && toggle.top - first < line * 3.0,
        "two lines of the six are shown: {toggle:?}"
    );
    let folded = height(harness);
    let toggle = middle_of(harness, window, Role::Button, "Show more");
    harness.click(window, toggle, 1);
    harness.settle(window, 2);
    assert!((height(harness) - folded - line * 4.0).abs() < 1.0);
    // The toggle is at the start of the line.
    for on in [false, true] {
        rtl(harness, on);
        harness.settle(window, 2);
        let part = drawn(harness, window, Role::Region, "Details");
        let toggle = drawn(harness, window, Role::Button, "Show less");
        let (left, right) = (toggle.left - part.left, part.right - toggle.right);
        assert!(if on {
            right < 1.0 && left > 1.0
        } else {
            left < 1.0 && right > 1.0
        });
    }
    rtl(harness, false);
    harness.close(window);
}

/// A bar starts where its label does, with its line at that end.
fn check_bar_list(harness: &mut Harness) {
    let window = stage(harness, |_, _| {
        BarList::new("Traffic", [BarListItem::new("a", "A", 50.0)])
            .max(100.0)
            .show_values(false)
    });
    let colors = harness.cx.update(|cx| {
        let palette = acme_ui::palette(cx);
        [
            palette.bar_list_bar,
            palette.bar_list_fill,
            palette.bar_list_track,
        ]
        .map(|color| [color.r, color.g, color.b])
    });
    for on in [false, true] {
        rtl(harness, on);
        harness.settle(window, 2);
        let row = drawn(harness, window, Role::ListItem, "A: 50");
        let middle = f64::midpoint(row.top, row.bottom);
        // From the start of the line: its first point, and a part of the way along.
        let at = [
            1.0,
            (row.right - row.left) * 0.4,
            (row.right - row.left) * 0.6,
        ]
        .map(|along| {
            let x = if on {
                row.right - along
            } else {
                row.left + along
            };
            pixel(harness, window, x, middle)
        });
        assert_eq!(at, colors, "right to left: {on}");
    }
    rtl(harness, false);
    harness.close(window);
}

pub fn check(harness: &mut Harness) {
    check_menu_height(harness);
    check_menubar(harness);
    check_toolbar(harness);
    check_scroll_area(harness);
    check_lightbox(harness);
    check_lightbox_zoom(harness);
    check_tour(harness);
    check_app_shell(harness);
    check_sidebar(harness);
    check_form_wizard(harness);
    check_sortable_list(harness);
    check_sorting_scrolls(harness);
    check_spoiler(harness);
    check_bar_list(harness);
}
