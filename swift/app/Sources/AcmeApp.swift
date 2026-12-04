import AcmeUI
import SwiftUI

@main
struct AcmeApp: App {
    @State private var darkMode = false

    var body: some Scene {
        WindowGroup {
            AcmeTheme(colorScheme: darkMode ? .dark : .light) {
                NavigationStack {
                    HomeView(
                        darkMode: darkMode,
                        onToggleTheme: { darkMode.toggle() }
                    )
                }
            }
        }
    }
}
