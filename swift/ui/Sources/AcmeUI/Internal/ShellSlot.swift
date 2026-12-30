import SwiftUI

public extension EnvironmentValues {
    /// Set in the drawer of an ``AcmeAppShell``, which gives the ``AcmeSidebar`` in it a width and a
    /// surface.
    ///
    /// Not in the file of either: `xds eject` copies that, and a shell and a sidebar of which one is
    /// a copy have to use the same key.
    @Entry var acmeInShellDrawer: Bool = false
}
