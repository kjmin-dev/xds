//! The built binary, run the way a script or CI would run it: no terminal on either end.
//!
//! One test binary for all of it: each file directly under `tests/` is linked on its own and
//! runs only after the one before has finished.

mod commands;
mod common;
mod self_update;
#[cfg(unix)]
mod upgrade;
