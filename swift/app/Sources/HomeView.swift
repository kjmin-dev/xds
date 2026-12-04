import AcmeUI
import SwiftUI

struct HomeView: View {
    let darkMode: Bool
    let onToggleTheme: () -> Void

    @Environment(\.acmeTheme) private var theme
    @State private var showDesign = false

    var body: some View {
        ZStack {
            theme.colors.backgroundBase.ignoresSafeArea()

            VStack(spacing: 0) {
                AcmeTopBar(title: "Acme", surface: .solid) {
                    AcmeIconButton(
                        icon: .sunMoon,
                        label: "Toggle color mode",
                        variant: .ghost,
                        size: .sm,
                        action: onToggleTheme
                    )
                }

                ScrollView(.vertical) {
                    VStack(alignment: .leading, spacing: theme.space.s4) {
                        AcmeText("Welcome to Acme", variant: .display, tone: .primary)
                        AcmeText(
                            "Native iOS components built in SwiftUI and UIKit from shared xds tokens.",
                            variant: .body,
                            tone: .secondary
                        )

                        AcmeCard(
                            title: "Design preview",
                            description: "Inspect every token, component, overlay, and glass surface in light and dark mode."
                        ) {
                            AcmeButton("Open design preview", variant: .primary, fullWidth: true) {
                                showDesign = true
                            }
                        }
                    }
                    .padding(theme.space.s4)
                }
            }
        }
        .navigationBarHidden(true)
        .navigationDestination(isPresented: $showDesign) {
            DesignScreen(onBack: { showDesign = false }, onToggleTheme: onToggleTheme)
                .navigationBarHidden(true)
        }
    }
}
