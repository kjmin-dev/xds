use std::process::{Command, Output, Stdio};

pub fn xds() -> Command {
    let mut command = Command::new(env!("CARGO_BIN_EXE_xds"));
    command
        .stdin(Stdio::null())
        .env_remove("NO_COLOR")
        .env_remove("FORCE_COLOR")
        .env_remove("CLICOLOR_FORCE");
    command
}

pub fn run(command: &mut Command) -> (Output, String, String) {
    let output = command.output().expect("xds starts");
    let stdout = String::from_utf8_lossy(&output.stdout).into_owned();
    let stderr = String::from_utf8_lossy(&output.stderr).into_owned();
    (output, stdout, stderr)
}
