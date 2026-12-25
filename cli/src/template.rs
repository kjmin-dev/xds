//! The template files that `build.rs` packed into the binary.

use std::collections::BTreeMap;
use std::io::Read as _;
use std::sync::OnceLock;

use flate2::read::GzDecoder;

/// The design data and the token tools, which most commands read alone.
static DESIGN: &[u8] = include_bytes!(concat!(env!("OUT_DIR"), "/design.tar.gz"));
/// Everything else.
static REST: &[u8] = include_bytes!(concat!(env!("OUT_DIR"), "/rest.tar.gz"));

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct File {
    pub contents: Vec<u8>,
    pub executable: bool,
}

/// Files by path, `/`-separated and relative to the project root.
pub type Files = BTreeMap<String, File>;

#[derive(Debug, Default)]
pub struct Template {
    /// The repository as it was when the binary was built, minus what `template.json` excludes.
    pub files: Files,
    /// `cli/overlay`: files written over the project root, such as the project's own README.
    pub overlay: Files,
}

pub fn template() -> &'static Template {
    static TEMPLATE: OnceLock<Template> = OnceLock::new();
    TEMPLATE.get_or_init(|| {
        let mut template = unpack(REST);
        template.files.extend(design().clone());
        template
    })
}

/// The files of the template under `design` and `tools/design-build`. A command that needs no
/// others answers without unpacking the rest, which takes most of its time.
pub fn design() -> &'static Files {
    static FILES: OnceLock<Files> = OnceLock::new();
    FILES.get_or_init(|| unpack(DESIGN).files)
}

/// The template's file at `path`.
pub fn file(path: &str) -> Option<&'static File> {
    design().get(path).or_else(|| template().files.get(path))
}

fn unpack(archive: &[u8]) -> Template {
    // The archive was written by build.rs in the same build, so failing to read it is a bug in
    // this crate rather than something the person running it can act on.
    read_archive(archive).expect("the embedded template is a valid archive")
}

fn read_archive(archive: &[u8]) -> std::io::Result<Template> {
    let mut template = Template::default();
    let mut tar = tar::Archive::new(GzDecoder::new(archive));
    for entry in tar.entries()? {
        let mut entry = entry?;
        let path = entry.path()?.to_string_lossy().into_owned();
        let executable = entry.header().mode()? & 0o111 != 0;
        let mut contents = Vec::with_capacity(entry.size() as usize);
        entry.read_to_end(&mut contents)?;
        let file = File {
            contents,
            executable,
        };
        if let Some(path) = path.strip_prefix("template/") {
            template.files.insert(path.to_owned(), file);
        } else if let Some(path) = path.strip_prefix("overlay/") {
            template.overlay.insert(path.to_owned(), file);
        }
    }
    Ok(template)
}

/// Git's rule of thumb: a NUL byte near the start means the file is not text.
pub fn is_binary(contents: &[u8]) -> bool {
    memchr::memchr(0, &contents[..contents.len().min(8 * 1024)]).is_some()
}
