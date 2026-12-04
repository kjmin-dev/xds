import AcmeUI
import AcmeUIPreview
import SwiftUI

struct DesignScreen: View {
    let onBack: () -> Void
    let onToggleTheme: () -> Void

    var body: some View {
        DesignPreview(onBack: onBack, onToggleTheme: onToggleTheme)
    }
}
