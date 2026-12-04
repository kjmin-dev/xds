import SwiftUI
import UIKit

/// A `UIHostingController` preconfigured for embedding xds SwiftUI components inside UIKit screens.
/// Applies `AcmeTheme`, `ComponentDefaults`, and `ComponentLabels`, uses a clear background, and
/// sizes itself automatically for Auto Layout (`sizingOptions = .intrinsicContentSize`).
@MainActor
public final class AcmeHostingController<Content: View>: UIHostingController<AnyView> {
    public init(
        theme: ThemeTokens? = nil,
        colorScheme: ColorScheme? = nil,
        input: Input? = nil,
        contrast: Contrast? = nil,
        fontFamily: String? = nil,
        defaults: ComponentDefaults = ComponentDefaults(),
        labels: ComponentLabels = ComponentLabels(),
        @ViewBuilder content: () -> Content
    ) {
        let wrapped = AnyView(
            AcmeTheme(
                theme: theme,
                colorScheme: colorScheme,
                input: input,
                contrast: contrast,
                fontFamily: fontFamily
            ) {
                AcmeDefaults(defaults) {
                    AcmeLabels(labels) {
                        content()
                    }
                }
            }
        )
        super.init(rootView: wrapped)
        sizingOptions = .intrinsicContentSize
        view.backgroundColor = .clear
    }

    @available(*, unavailable)
    @MainActor @objc dynamic required init?(coder aDecoder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }
}

public extension UIHostingConfiguration {
    /// Creates a `UIHostingConfiguration` wrapped in `AcmeTheme`, for `UITableViewCell` and
    /// `UICollectionViewCell` integration in UIKit apps.
    @MainActor
    static func acme<V: View>(
        theme: ThemeTokens? = nil,
        colorScheme: ColorScheme? = nil,
        defaults: ComponentDefaults = ComponentDefaults(),
        labels: ComponentLabels = ComponentLabels(),
        @ViewBuilder content: () -> V
    ) -> UIHostingConfiguration<AnyView, EmptyView> where Content == AnyView, Background == EmptyView {
        UIHostingConfiguration {
            AnyView(
                AcmeTheme(theme: theme, colorScheme: colorScheme) {
                    AcmeDefaults(defaults) {
                        AcmeLabels(labels) {
                            content()
                        }
                    }
                }
            )
        }
    }
}
