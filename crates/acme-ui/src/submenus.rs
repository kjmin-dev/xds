//! The submenus of a [`Menu`](crate::Menu) and of a [`Menubar`](crate::Menubar) that are open, and
//! what the pointer and the keys do to them. How they are drawn is in `overlays.rs`.
//!
//! A menu is known by its depth: 0 is the one that the control opens, and each submenu is one
//! deeper than the menu its row is in. GPUI Component's own submenus close as soon as the pointer
//! is on another row, so the way over the rows between is kept here.

use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;
use std::time::Duration;

use gpui_kit::{App, Bounds, Context, ElementId, Entity, FocusHandle, Pixels, Point, Task, Window};

/// How long the pointer rests on a row before its submenu opens, and how long it may rest over
/// other rows on its way to one that is open before that closes.
const HOVER_DELAY: Duration = Duration::from_millis(200);
const REST_DELAY: Duration = Duration::from_millis(300);

/// An open submenu.
struct Open {
    /// The place of its row in the menu before it.
    index: usize,
    row: FocusHandle,
    /// The keyboard opened it, and its first item has yet to take the focus: the rows are only
    /// there in the frame that draws them.
    enters: bool,
}

/// The row the pointer came to while something else is to happen first.
struct Resting {
    depth: usize,
    index: usize,
    /// Its focus, if it opens a submenu.
    opens: Option<FocusHandle>,
    came_to: Point<Pixels>,
    wait: Task<()>,
}

#[derive(Default)]
struct State {
    open: Vec<Open>,
    resting: Option<Resting>,
}

/// Where each menu and each row that opens one was last drawn.
#[derive(Default)]
struct Drawn {
    menus: HashMap<usize, Bounds<Pixels>>,
    rows: HashMap<(usize, usize), Bounds<Pixels>>,
}

/// The submenus of one menu, for the handlers that open and close them. They are kept only while
/// that menu is drawn, so it opens without any.
#[derive(Clone)]
pub struct Submenus {
    state: Entity<State>,
    drawn: Rc<RefCell<Drawn>>,
}

impl State {
    fn open(
        &mut self,
        depth: usize,
        index: usize,
        row: &FocusHandle,
        enters: bool,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        self.resting = None;
        if let Some(open) = self.open.get_mut(depth)
            && open.index == index
        {
            open.enters |= enters;
        } else {
            row.focus(window, cx);
            self.open.truncate(depth);
            self.open.push(Open {
                index,
                row: row.clone(),
                enters,
            });
        }
        cx.notify();
    }

    fn close(&mut self, depth: usize, window: &mut Window, cx: &mut Context<Self>) -> bool {
        self.resting = None;
        let Some(closed) = self.open.drain(depth.saturating_sub(1)..).next() else {
            return false;
        };
        closed.row.focus(window, cx);
        cx.notify();
        true
    }

    fn rested(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        let Some(resting) = self.resting.take() else {
            return;
        };
        match resting.opens {
            Some(row) => self.open(resting.depth, resting.index, &row, false, window, cx),
            None => {
                self.close_after(resting.depth, window, cx);
            }
        }
    }

    fn close_after(&mut self, depth: usize, window: &mut Window, cx: &mut Context<Self>) -> bool {
        self.open.len() > depth && self.close(depth + 1, window, cx)
    }

    fn wait_for(delay: Duration, window: &Window, cx: &Context<Self>) -> Task<()> {
        cx.spawn_in(window, async move |state, cx| {
            cx.background_executor().timer(delay).await;
            let _ = state.update_in(cx, Self::rested);
        })
    }
}

impl Submenus {
    pub fn of(id: &ElementId, window: &mut Window, cx: &mut App) -> Self {
        let state = window.use_keyed_state((id.clone(), "submenus"), cx, |_, _| State::default());
        let drawn = window
            .use_keyed_state((id.clone(), "drawn-menus"), cx, |_, _| {
                Rc::<RefCell<Drawn>>::default()
            })
            .read(cx)
            .clone();
        Self { state, drawn }
    }

    /// The place of the row of each open submenu in the menu before it.
    pub fn open_rows(&self, cx: &App) -> Vec<usize> {
        self.state
            .read(cx)
            .open
            .iter()
            .map(|open| open.index)
            .collect()
    }

    pub fn is_open(&self, depth: usize, index: usize, cx: &App) -> bool {
        self.state
            .read(cx)
            .open
            .get(depth)
            .is_some_and(|open| open.index == index)
    }

    /// Opens the submenu of the row at `index` of the menu at `depth`, in place of the one that is
    /// open beside that menu. It `enters` it for a key, which puts the focus on its first item.
    pub fn open(
        &self,
        depth: usize,
        index: usize,
        row: &FocusHandle,
        enters: bool,
        window: &mut Window,
        cx: &mut App,
    ) {
        self.state.update(cx, |state, cx| {
            state.open(depth, index, row, enters, window, cx);
        });
    }

    /// Whether the menu at `depth` is drawn for the first time after a key opened it.
    pub fn take_enters(&self, depth: usize, cx: &mut App) -> bool {
        self.state.update(cx, |state, _| {
            depth
                .checked_sub(1)
                .and_then(|before| state.open.get_mut(before))
                .is_some_and(|open| std::mem::take(&mut open.enters))
        })
    }

    /// Goes out of the innermost submenu there is from the menu at `depth` on, with the focus back
    /// on its row. Returns whether there was one.
    pub fn leave(&self, depth: usize, window: &mut Window, cx: &mut App) -> bool {
        self.state.update(cx, |state, cx| {
            state.close_after(depth, window, cx) || (depth > 0 && state.close(depth, window, cx))
        })
    }

    /// Closes the submenus opened from the menu at `depth`, whose keys moved on.
    pub fn forget(&self, depth: usize, cx: &mut App) {
        self.state.update(cx, |state, cx| {
            state.resting = None;
            if state.open.len() > depth {
                state.open.truncate(depth);
                cx.notify();
            }
        });
    }

    /// Follows the pointer onto a row and off it. `opens` is the focus of one with a submenu.
    pub fn point(
        &self,
        (depth, index): (usize, usize),
        opens: Option<FocusHandle>,
        hovered: bool,
        window: &mut Window,
        cx: &mut App,
    ) {
        let came_to = window.mouse_position();
        self.state.update(cx, |state, cx| {
            if !hovered {
                state
                    .resting
                    .take_if(|resting| (resting.depth, resting.index) == (depth, index));
                return;
            }
            state.resting = None;
            let open = state.open.get(depth).map(|open| open.index);
            if open == Some(index) || (open.is_none() && opens.is_none()) {
                return;
            }
            let delay = if open.is_some() {
                REST_DELAY
            } else {
                HOVER_DELAY
            };
            state.resting = Some(Resting {
                depth,
                index,
                opens,
                came_to,
                wait: State::wait_for(delay, window, cx),
            });
        });
    }

    /// Follows the pointer over the rows: for as long as it moves toward the open submenu, the rows
    /// in between do not close it.
    pub fn moved(&self, to: Point<Pixels>, window: &mut Window, cx: &mut App) {
        let drawn = self.drawn.clone();
        self.state.update(cx, |state, cx| {
            let open = state.open.len();
            let Some(resting) = &mut state.resting else {
                return;
            };
            let Some(submenu) = drawn.borrow().menus.get(&(resting.depth + 1)).copied() else {
                return;
            };
            if open <= resting.depth {
                return;
            }
            if is_toward(to, resting.came_to, submenu) {
                resting.wait = State::wait_for(REST_DELAY, window, cx);
            } else {
                state.rested(window, cx);
            }
        });
    }

    /// Whether a point is in one of the open submenus.
    pub fn hold(&self, point: Point<Pixels>, cx: &App) -> bool {
        let drawn = self.drawn.borrow();
        (1..=self.state.read(cx).open.len())
            .filter_map(|depth| drawn.menus.get(&depth))
            .any(|menu| menu.contains(&point))
    }

    /// Where the row was last drawn.
    pub fn row_bounds(&self, depth: usize, index: usize) -> Bounds<Pixels> {
        self.drawn
            .borrow()
            .rows
            .get(&(depth, index))
            .copied()
            .unwrap_or_default()
    }

    /// Keeps where a row is drawn. Returns whether it is another place than before.
    pub fn place_row(&self, depth: usize, index: usize, bounds: Bounds<Pixels>) -> bool {
        self.drawn.borrow_mut().rows.insert((depth, index), bounds) != Some(bounds)
    }

    pub fn place_menu(&self, depth: usize, bounds: Bounds<Pixels>) {
        self.drawn.borrow_mut().menus.insert(depth, bounds);
    }
}

/// Whether `point` is in the triangle from `from` to the side of `target` that faces it.
fn is_toward(point: Point<Pixels>, from: Point<Pixels>, target: Bounds<Pixels>) -> bool {
    if point == from {
        return true;
    }
    let side = if from.x <= target.center().x {
        target.left()
    } else {
        target.right()
    };
    if side == from.x {
        return true;
    }
    // How far along the way it is, by which the triangle has opened.
    let along = (point.x - from.x) / (side - from.x);
    let top = from.y + (target.top() - from.y) * along;
    let bottom = from.y + (target.bottom() - from.y) * along;
    (0.0..=1.0).contains(&along) && point.y >= top && point.y <= bottom
}

#[cfg(test)]
mod tests {
    use gpui_kit::{Bounds, point, px, size};

    use super::is_toward;

    #[test]
    fn the_way_to_a_submenu_is_the_triangle_to_its_nearer_side() {
        let from = point(px(100.0), px(100.0));
        let right = Bounds::new(point(px(200.0), px(80.0)), size(px(100.0), px(200.0)));
        let left = Bounds::new(point(px(-100.0), px(80.0)), size(px(100.0), px(200.0)));
        for (x, y, toward) in [
            (100.0, 100.0, true),
            (150.0, 120.0, true),
            (150.0, 189.0, true),
            (150.0, 191.0, false),
            (150.0, 89.0, false),
            (99.0, 110.0, false),
            (100.0, 120.0, false),
        ] {
            assert_eq!(
                is_toward(point(px(x), px(y)), from, right),
                toward,
                "{x}, {y}"
            );
            let mirrored = point(px(200.0 - x), px(y));
            assert_eq!(is_toward(mirrored, from, left), toward, "{x}, {y} mirrored");
        }
    }
}
