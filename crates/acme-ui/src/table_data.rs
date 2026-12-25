//! The rows of a long table, kept between frames.
//!
//! A [`Table`](crate::Table) given its rows draws those in view, but the app still hands it
//! every row in every frame, and sorts them all again when one changes: for fifty thousand
//! rows, 3 ms a frame to make the rows and 0.5 ms to sort them (`examples/bench_large_data.rs`).
//! [`TableData`] keeps the app's records in an index that stays sorted and filtered as they
//! change, one at a time, and the table reads from it only the rows it draws. It also knows
//! whether a change reached the rows the table last drew ([`TableData::stale`]), so a feed of
//! changes to a long table asks for a frame only when one shows.
//!
//! The index is `zwire-collections`' [`Collection`]: sorted blocks of rows with the app's
//! comparison, where a change costs the logarithm of the rows and a window of rows the rows it
//! holds.

use std::cell::RefCell;
use std::cmp::Ordering;
use std::rc::Rc;

use gpui_kit::SharedString;
use zwire_collections::Collection;
use zwire_collections::TopKViewId;

use crate::table::TableRow;
use crate::table::TableRows;
use crate::table::longest_word;
use crate::table::word_width;

type Key<T> = Rc<dyn Fn(&T) -> SharedString>;
type Compare<T> = Rc<dyn Fn(&T, &T) -> Ordering>;
type Filter<T> = Rc<dyn Fn(&T) -> bool>;
type Cells<T> = Box<dyn Fn(&T) -> Vec<SharedString>>;
type Index<T> = Collection<
    T,
    SharedString,
    Box<dyn Fn(&T) -> SharedString>,
    Box<dyn Fn(&T, &T) -> Ordering>,
    Box<dyn Fn(&T) -> bool>,
>;

/// What a table reads of the rows an app keeps, whatever the app's record is.
pub trait KeptRows {
    /// The rows the table shows: those the filter lets through.
    fn len(&self) -> usize;
    /// Whether no rows pass the filter.
    fn is_empty(&self) -> bool {
        self.len() == 0
    }
    /// The row at `index` among those shown, in their order.
    fn row(&self, index: usize) -> Option<TableRow>;
    /// How many characters the longest word of a column has, in any row.
    fn longest_word(&self, column: usize) -> usize;
    /// How wide the widest word of a column is, in any row, as [`word_width`] rates it.
    fn widest_word(&self, column: usize) -> usize;
    /// The table drew the rows before `end`: a change among them makes it stale.
    fn shown(&self, end: usize);
}

/// The rows the table shows are watched from the first to a multiple of this past the last it
/// drew, so that a scroll of a few rows watches the same rows.
const WATCH_STEP: usize = 64;

struct Kept<T> {
    index: Index<T>,
    key: Key<T>,
    cells: Cells<T>,
    compare: Compare<T>,
    filter: Filter<T>,
    /// For each column, how many records have a longest word of each length. The widest column
    /// is then known without reading the records, and is right after one leaves.
    words: Vec<Vec<u32>>,
    /// The same of how wide the widest word is.
    widths: Vec<Vec<u32>>,
    /// The rows the table last drew, from the first, as the index watches them, and up to
    /// which row.
    watched: Option<(TopKViewId, usize)>,
    /// How many rows there were when the table last drew them.
    shown_of: usize,
    /// A change reached the rows the table last drew.
    stale: bool,
}

/// One more record, or one fewer, whose longest word of a column has `length` characters.
fn count_word(words: &mut Vec<Vec<u32>>, column: usize, length: usize, add: bool) {
    if words.len() <= column {
        words.resize_with(column + 1, Vec::new);
    }
    let counts = &mut words[column];
    if counts.len() <= length {
        counts.resize(length + 1, 0);
    }
    if add {
        counts[length] += 1;
    } else {
        counts[length] = counts[length].saturating_sub(1);
    }
}

/// The greatest length of a column that any record has.
fn most(words: &[Vec<u32>], column: usize) -> usize {
    words
        .get(column)
        .and_then(|counts| counts.iter().rposition(|&records| records > 0))
        .unwrap_or_default()
}

impl<T: 'static> Kept<T> {
    fn count_words(&mut self, item: &T, add: bool) {
        for (column, text) in (self.cells)(item).iter().enumerate() {
            count_word(&mut self.words, column, longest_word(text), add);
            count_word(&mut self.widths, column, word_width(text), add);
        }
    }

    fn recount_words(&mut self) {
        self.words.clear();
        self.widths.clear();
        let mut words = std::mem::take(&mut self.words);
        let mut widths = std::mem::take(&mut self.widths);
        for item in self.index.values_by_key() {
            for (column, text) in (self.cells)(item).iter().enumerate() {
                count_word(&mut words, column, longest_word(text), true);
                count_word(&mut widths, column, word_width(text), true);
            }
        }
        self.words = words;
        self.widths = widths;
    }

    fn upsert(&mut self, item: T) {
        let key = (self.key)(&item);
        if let Some(was) = self.index.delete(&key) {
            self.count_words(&was, false);
        }
        self.count_words(&item, true);
        self.index.upsert(item);
    }

    fn reorder(&mut self) {
        let (compare, filter) = (self.compare.clone(), self.filter.clone());
        self.index.set_ordering(
            Box::new(move |a, b| compare(a, b)),
            Box::new(move |item| filter(item)),
        );
    }

    /// Whether the rows the table last drew are others now, which the index knows for sure
    /// only once it has looked.
    fn look(&mut self) -> bool {
        if let Some((view, _)) = self.watched
            && self.index.is_view_dirty(view)
            && self.index.sync_view(view)
        {
            self.stale = true;
        }
        self.stale || self.watched.is_none() || self.index.indexed_len() != self.shown_of
    }
}

/// The rows of a [`Table`](crate::Table) as an app keeps them: its own records, sorted and
/// filtered as they change. Give the table a reference to it in place of the rows
/// (`.rows(&data)`); a long table then reads only the rows in view, and a record that changes
/// costs its own place, not a sort of them all.
///
/// A record is known by its key, which is also its row's id. The rows are in the order of
/// [`sort_by`](Self::sort_by), and by their keys where it finds two the same or until one is
/// given. Cloning it gives another handle on the same rows.
///
/// ```ignore
/// let orders = TableData::new(
///     |order: &Order| order.id.clone(),
///     |order: &Order| [order.customer.clone(), order.amount_text.clone()],
/// );
/// orders.extend(loaded);
/// orders.sort_by(|a, b| b.amount.cmp(&a.amount));
/// // In render:
/// Table::new("orders", "Orders", columns).rows(&orders)
/// // When one changes:
/// orders.upsert(order);
/// if orders.stale() {
///     cx.notify();
/// }
/// ```
pub struct TableData<T>(Rc<RefCell<Kept<T>>>);

impl<T> Clone for TableData<T> {
    fn clone(&self) -> Self {
        Self(self.0.clone())
    }
}

impl<T: 'static> TableData<T> {
    /// Rows of the app's records: `key` names a record, and `cells` gives its values, one for
    /// each column in the columns' order.
    pub fn new<C>(
        key: impl Fn(&T) -> SharedString + 'static,
        cells: impl Fn(&T) -> C + 'static,
    ) -> Self
    where
        C: IntoIterator<Item: Into<SharedString>>,
    {
        let key: Key<T> = Rc::new(key);
        let index_key = key.clone();
        Self(Rc::new(RefCell::new(Kept {
            index: Collection::with_filter(
                Box::new(move |item: &T| index_key(item)) as Box<dyn Fn(&T) -> SharedString>,
                Box::new(|_: &T, _: &T| Ordering::Equal) as Box<dyn Fn(&T, &T) -> Ordering>,
                Box::new(|_: &T| true) as Box<dyn Fn(&T) -> bool>,
            ),
            key,
            cells: Box::new(move |item| cells(item).into_iter().map(Into::into).collect()),
            compare: Rc::new(|_, _| Ordering::Equal),
            filter: Rc::new(|_| true),
            words: Vec::new(),
            widths: Vec::new(),
            watched: None,
            shown_of: 0,
            stale: false,
        })))
    }

    /// Adds a record, or puts it in the place of the one with its key, where the order has it.
    pub fn upsert(&self, item: T) {
        self.0.borrow_mut().upsert(item);
    }

    /// Adds each record, or puts it in the place of the one with its key.
    pub fn extend(&self, items: impl IntoIterator<Item = T>) {
        let mut kept = self.0.borrow_mut();
        if kept.index.is_empty() {
            // Nothing to take the place of: the index sorts them all at once. Two of them with
            // one key leave the later, so the words are counted of the records that stayed.
            kept.index.upsert_many(items);
            kept.recount_words();
        } else {
            for item in items {
                kept.upsert(item);
            }
        }
    }

    /// Takes out the record with `key`, and gives it back if there was one.
    pub fn remove(&self, key: &SharedString) -> Option<T> {
        let mut kept = self.0.borrow_mut();
        let was = kept.index.delete(key)?;
        kept.count_words(&was, false);
        Some(was)
    }

    /// Takes out every record.
    pub fn clear(&self) {
        let mut kept = self.0.borrow_mut();
        kept.index.clear();
        kept.words.clear();
        kept.widths.clear();
    }

    /// Reads the record with `key`, if there is one.
    pub fn with<R>(&self, key: &SharedString, read: impl FnOnce(&T) -> R) -> Option<R> {
        self.0.borrow().index.get(key).map(read)
    }

    /// How many rows the table shows: the records the filter lets through.
    pub fn len(&self) -> usize {
        self.0.borrow().index.indexed_len()
    }

    /// Whether the table shows no row.
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// The order of the rows from now on, as the app's `on_sort_change` asks for it. Records
    /// the comparison finds the same are in the order of their keys.
    pub fn sort_by(&self, compare: impl Fn(&T, &T) -> Ordering + 'static) {
        let mut kept = self.0.borrow_mut();
        kept.compare = Rc::new(compare);
        kept.reorder();
    }

    /// Shows only the records `filter` lets through, from now on. The columns stay as wide as
    /// every record needs, so they do not move as a search narrows the rows.
    pub fn filter_by(&self, filter: impl Fn(&T) -> bool + 'static) {
        let mut kept = self.0.borrow_mut();
        kept.filter = Rc::new(filter);
        kept.reorder();
    }

    /// Whether the table as it was last drawn no longer shows these rows as they are: a row it
    /// drew changed, came or left, or there are more or fewer rows. A change to a row past
    /// those it drew leaves it as it is, so an app that asks before `cx.notify()` draws a long
    /// table only when a change shows.
    pub fn stale(&self) -> bool {
        self.0.borrow_mut().look()
    }
}

impl<T: 'static> KeptRows for RefCell<Kept<T>> {
    fn len(&self) -> usize {
        self.borrow().index.indexed_len()
    }

    fn row(&self, index: usize) -> Option<TableRow> {
        let kept = self.borrow();
        let item = *kept.index.range(index, 1).first()?;
        Some(TableRow::new((kept.key)(item), (kept.cells)(item)))
    }

    fn longest_word(&self, column: usize) -> usize {
        most(&self.borrow().words, column)
    }

    fn widest_word(&self, column: usize) -> usize {
        most(&self.borrow().widths, column)
    }

    fn shown(&self, end: usize) {
        let mut kept = self.borrow_mut();
        let end = end.next_multiple_of(WATCH_STEP).max(WATCH_STEP);
        let view = match kept.watched {
            Some((view, watched)) if watched == end => view,
            watched => {
                if let Some((view, _)) = watched {
                    kept.index.unwatch_top_k(view);
                }
                let view = kept.index.watch_top_k(end);
                kept.watched = Some((view, end));
                view
            }
        };
        kept.index.sync_view(view);
        kept.shown_of = kept.index.indexed_len();
        kept.stale = false;
    }
}

impl<T: 'static> From<&TableData<T>> for TableRows {
    fn from(data: &TableData<T>) -> Self {
        Self::kept(data.0.clone())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Clone)]
    struct Order {
        id: u32,
        customer: &'static str,
        amount: i64,
    }

    fn data() -> TableData<Order> {
        TableData::new(
            |order: &Order| format!("o{}", order.id).into(),
            |order: &Order| [order.customer.to_owned(), order.amount.to_string()],
        )
    }

    fn order(id: u32, customer: &'static str, amount: i64) -> Order {
        Order {
            id,
            customer,
            amount,
        }
    }

    fn ids(data: &TableData<Order>) -> Vec<String> {
        (0..data.len())
            .map(|index| data.0.row(index).expect("a row").id.to_string())
            .collect()
    }

    #[test]
    fn the_rows_stay_in_order_as_records_change() {
        let data = data();
        data.extend([
            order(1, "Ada", 30),
            order(2, "Grace", 10),
            order(3, "Alan", 20),
        ]);
        // By their keys until an order is given.
        assert_eq!(ids(&data), ["o1", "o2", "o3"]);
        data.sort_by(|a, b| b.amount.cmp(&a.amount));
        assert_eq!(ids(&data), ["o1", "o3", "o2"]);
        // One record changes: it alone moves.
        data.upsert(order(2, "Grace", 40));
        assert_eq!(ids(&data), ["o2", "o1", "o3"]);
        data.upsert(order(4, "Edsger", 25));
        assert_eq!(ids(&data), ["o2", "o1", "o4", "o3"]);
        assert_eq!(
            data.remove(&"o1".into()).map(|order| order.amount),
            Some(30)
        );
        assert_eq!(ids(&data), ["o2", "o4", "o3"]);
        assert_eq!(
            data.with(&"o4".into(), |order| order.customer),
            Some("Edsger")
        );
    }

    #[test]
    fn a_filter_shows_the_records_it_lets_through() {
        let data = data();
        data.extend([
            order(1, "Ada", 30),
            order(2, "Grace", 10),
            order(3, "Alan", 20),
        ]);
        data.filter_by(|order| order.customer.starts_with('A'));
        assert_eq!(ids(&data), ["o1", "o3"]);
        assert_eq!(data.len(), 2);
        // A record that comes to pass the filter shows, and one that stops passing leaves.
        data.upsert(order(2, "Annie", 10));
        data.upsert(order(1, "Barbara", 30));
        assert_eq!(ids(&data), ["o2", "o3"]);
        data.filter_by(|_| true);
        assert_eq!(data.len(), 3);
    }

    #[test]
    fn the_longest_word_of_a_column_follows_the_records() {
        let data = data();
        data.extend([
            order(1, "Ada Lovelace", 30),
            order(2, "Grace Brewster Hopper", 1000),
        ]);
        assert_eq!(data.0.longest_word(0), 8);
        assert_eq!(data.0.longest_word(1), 4);
        // As many characters as "Brewster", and wider ones.
        assert_eq!(data.0.widest_word(0), word_width("Lovelace"));
        assert_eq!(data.0.longest_word(2), 0);
        // The longest goes: the column is as wide as the next one needs.
        data.remove(&"o2".into());
        assert_eq!(data.0.longest_word(0), 8);
        data.upsert(order(1, "Ada", 30));
        assert_eq!(data.0.longest_word(0), 3);
        assert_eq!(data.0.longest_word(1), 2);
        data.clear();
        assert_eq!(data.0.longest_word(0), 0);
        assert_eq!(data.0.widest_word(0), 0);
        assert!(data.is_empty());
        // Two records with one key, given at once: the later stays, and is counted alone.
        data.extend([order(7, "Grace Brewster Hopper", 1), order(7, "Ada", 2)]);
        assert_eq!(data.len(), 1);
        assert_eq!(data.0.longest_word(0), 3);
    }

    #[test]
    fn a_change_past_the_rows_drawn_leaves_the_table_as_it_is() {
        let data = data();
        data.extend((0..2000).map(|id| order(id, "Ada", i64::from(id))));
        data.sort_by(|a, b| b.amount.cmp(&a.amount));
        // Never drawn: there is everything to draw.
        assert!(data.stale());
        data.0.shown(40);
        assert!(!data.stale());
        // The last of the order, far past the rows drawn, changes and stays where it is.
        data.upsert(order(0, "Grace", -5));
        assert!(!data.stale());
        // It comes to the top: the rows drawn are others.
        data.upsert(order(0, "Grace", 9000));
        assert!(data.stale());
        data.0.shown(40);
        assert!(!data.stale());
        // One more row is a longer table, wherever the row is.
        data.upsert(order(5000, "Alan", -9));
        assert!(data.stale());
        data.0.shown(40);
        // Another order, or another filter, is another table.
        data.sort_by(|a, b| a.amount.cmp(&b.amount));
        assert!(data.stale());
    }
}
