import SwiftUI
import UIKit
import XCTest

extension UIWindow {
    /// The scene UIKit makes for windows that have none ends with the last of them, so one stays.
    private static let first = UIWindow(frame: .zero)

    /// Shows the window without making it the key one. A key window, like a scene that ends, turns
    /// to the device's service for keyboard events, and the tests run on a simulator that is not
    /// booted (`swift/scripts/run.ts`).
    func show() {
        // The screen of such a simulator has no scale either.
        traitOverrides.displayScale = 3
        Self.first.isHidden = false
        isHidden = false
    }
}

/// Runs the main run loop until `condition` holds, and tells whether it came to that. The limit is
/// for a failure alone: what is waited for takes as long as the machine is busy.
@MainActor
func waits(upTo seconds: TimeInterval = 20, until condition: () -> Bool) -> Bool {
    let limit = Date().addingTimeInterval(seconds)
    while !condition() {
        guard Date() < limit else { return false }
        RunLoop.main.run(until: Date().addingTimeInterval(0.01))
    }
    return true
}

/// A view in a window the size of a phone, and what UIKit and assistive technology make of it.
@MainActor
final class HostedView {
    let window: UIWindow

    /// SwiftUI builds its accessibility tree only while something reads it. This is the switch
    /// that UI tests throw in the apps they drive.
    private static let readsAccessibility: Void = {
        guard let library = dlopen("/usr/lib/libAccessibility.dylib", RTLD_NOW),
            let symbol = dlsym(library, "_AXSSetAutomationEnabled")
        else { return }
        typealias Switch = @convention(c) (Int32) -> Void
        unsafeBitCast(symbol, to: Switch.self)(1)
    }()

    convenience init<Content: View>(
        _ content: Content, width: CGFloat = 390, height: CGFloat = 844
    ) {
        self.init(controller: UIHostingController(rootView: content), width: width, height: height)
    }

    private init(controller: UIViewController, width: CGFloat, height: CGFloat) {
        _ = Self.readsAccessibility
        window = UIWindow(frame: CGRect(x: 0, y: 0, width: width, height: height))
        window.rootViewController = controller
        window.show()
        settle()
    }

    /// The overlay this view has opened, in a window of its own. UIKit takes an overlay from a
    /// process without an app and never comes to show it.
    func overlay(file: StaticString = #filePath, line: UInt = #line) throws -> HostedView {
        let presented = try XCTUnwrap(
            window.rootViewController?.presentedViewController, "nothing is open",
            file: file, line: line)
        return HostedView(
            controller: presented, width: window.bounds.width, height: window.bounds.height)
    }

    func settle(_ seconds: TimeInterval = 0.3) {
        window.layoutIfNeeded()
        RunLoop.main.run(until: Date().addingTimeInterval(seconds))
    }

    /// The scroll views, from the outermost in.
    var scrollViews: [UIScrollView] { views() }

    func views<Wanted: UIView>(_ type: Wanted.Type = Wanted.self) -> [Wanted] {
        func collect(_ view: UIView) -> [Wanted] {
            ((view as? Wanted).map { [$0] } ?? []) + view.subviews.flatMap(collect)
        }
        return collect(window)
    }

    /// The layers without sublayers: a text, an icon or a shape each.
    func leaves(in visible: CGRect? = nil) -> [CALayer] {
        func collect(_ layer: CALayer) -> [CALayer] {
            guard let sublayers = layer.sublayers, !sublayers.isEmpty else { return [layer] }
            return sublayers.flatMap(collect)
        }
        let all = collect(window.layer)
        guard let visible else { return all }
        return all.filter { layer in
            layer.contents != nil && visible.contains(layer.convert(layer.bounds, to: window.layer))
        }
    }

    func scrollToEnd(_ scrollView: UIScrollView) {
        let end = scrollView.contentSize.height - scrollView.bounds.height
            + scrollView.adjustedContentInset.bottom
        scrollView.setContentOffset(CGPoint(x: scrollView.contentOffset.x, y: end), animated: false)
        settle()
    }

    /// How opaque each layer is on the screen now, in the middle of an animation as well.
    var opacities: [Float] {
        func collect(_ layer: CALayer) -> [Float] {
            [(layer.presentation() ?? layer).opacity] + (layer.sublayers ?? []).flatMap(collect)
        }
        return collect(window.layer)
    }

    /// What is drawn in `frame` of the window.
    func image(of frame: CGRect) -> Data? {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        return UIGraphicsImageRenderer(bounds: frame, format: format).image { context in
            window.rootViewController?.view.layer.render(in: context.cgContext)
        }
        .pngData()
    }

    /// The elements of assistive technology, in the order it goes through them.
    var elements: [NSObject] {
        var visited: Set<ObjectIdentifier> = []
        func collect(_ object: NSObject) -> [NSObject] {
            guard visited.insert(ObjectIdentifier(object)).inserted,
                !object.accessibilityElementsHidden
            else { return [] }
            if object.isAccessibilityElement { return [object] }
            // A container lists its elements in one of two ways, and a scroll view has them in
            // the views it scrolls.
            let count = object.accessibilityElementCount()
            let indexed = count == NSNotFound ? [] : (0..<max(0, count)).compactMap {
                object.accessibilityElement(at: $0) as? NSObject
            }
            let children = (object.accessibilityElements as? [NSObject] ?? []) + indexed
                + ((object as? UIView)?.subviews ?? [])
            return children.flatMap(collect)
        }
        return collect(window)
    }

    func element(_ label: String) -> NSObject? {
        elements.first { $0.accessibilityLabel == label }
    }

    func press(_ label: String, file: StaticString = #filePath, line: UInt = #line) throws {
        let found = try XCTUnwrap(
            element(label), "no \(label) among \(elements.map { $0.accessibilityLabel ?? "-" })",
            file: file, line: line)
        XCTAssertTrue(found.accessibilityActivate(), "\(label) takes no press", file: file, line: line)
        settle()
    }

    /// Performs an action that assistive technology offers on the element.
    func perform(_ action: String, on label: String, file: StaticString = #filePath, line: UInt = #line) throws {
        let found = try XCTUnwrap(element(label), "no \(label)", file: file, line: line)
        let actions = found.accessibilityCustomActions ?? []
        let match = try XCTUnwrap(
            actions.first { $0.name == action }, "no \(action) among \(actions.map(\.name))",
            file: file, line: line)
        if let handler = match.actionHandler {
            _ = handler(match)
        } else {
            _ = match.target?.perform(match.selector, with: match)
        }
        settle()
    }
}

/// What an image shows, point by point.
struct Pixels {
    let width: Int
    let height: Int
    private var data: [UInt8]

    init?(png: Data) {
        guard let image = UIImage(data: png)?.cgImage,
            let space = CGColorSpace(name: CGColorSpace.sRGB)
        else { return nil }
        (width, height) = (image.width, image.height)
        data = [UInt8](repeating: 0, count: 4 * image.width * image.height)
        guard let context = CGContext(
            data: &data, width: width, height: height, bitsPerComponent: 8,
            bytesPerRow: 4 * width, space: space,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        else { return nil }
        context.setFillColor(UIColor.white.cgColor)
        context.fill(CGRect(x: 0, y: 0, width: width, height: height))
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
    }

    subscript(x: Int, y: Int) -> SIMD3<Double> {
        let first = 4 * (y * width + x)
        return SIMD3(Double(data[first]), Double(data[first + 1]), Double(data[first + 2])) / 255
    }

    /// How many points are plainly another color in `other`, which may lie up to a point higher or
    /// lower: at the end of a long scroll the same text is a fraction of one off.
    func apart(from other: Pixels) -> Int {
        guard width == other.width, height == other.height else { return .max }
        return data.withUnsafeBufferPointer { own in
            other.data.withUnsafeBufferPointer { others in
                (-1...1).map { shift in
                    // The green of each point says enough, and all three take a second.
                    stride(from: 4 * width + 1, to: 4 * width * (height - 1), by: 4).reduce(into: 0) {
                        if abs(Int(own[$1]) - Int(others[$1 + 4 * width * shift])) > 128 { $0 += 1 }
                    }
                }
                .min() ?? .max
            }
        }
    }

    func columns(
        rows: Range<Int>, within columns: Range<Int>? = nil, where matches: (SIMD3<Double>) -> Bool
    ) -> [Int] {
        (columns ?? 0..<width).filter { x in rows.contains { matches(self[x, $0]) } }
    }

    static func near(_ pixel: SIMD3<Double>, _ color: UIColor) -> Bool {
        var (r, g, b, a): (CGFloat, CGFloat, CGFloat, CGFloat) = (0, 0, 0, 0)
        color.getRed(&r, green: &g, blue: &b, alpha: &a)
        let apart = pixel - SIMD3(Double(r), Double(g), Double(b))
        return abs(apart.x) < 0.04 && abs(apart.y) < 0.04 && abs(apart.z) < 0.04
    }
}
