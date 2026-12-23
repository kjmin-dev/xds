//! The rows of a long list, of which only those near the view are made.

use std::rc::Rc;

use nsh_core::prelude::*;

/// A list of `count` rows, each as `row` draws it. NSH makes what is in a cell once and then has
/// the cell show other rows as the list scrolls or changes, so what a row says has to follow the
/// cell's position: here the whole row does.
pub(crate) fn rows_of<R: IntoElement>(
    count: impl IntoReactive<usize>,
    row: impl Fn(Position) -> R + 'static,
) -> List {
    let row = Rc::new(row);
    list(count, move |at: Position| {
        let row = row.clone();
        dynamic(move || row(at).into_element())
    })
}
