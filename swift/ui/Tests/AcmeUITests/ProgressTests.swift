import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

/// What says how far something is, or what it reports: a bar, the files of an upload, a toast.
@MainActor
final class ProgressTests: XCTestCase {
    private let colors = defaultTheme.light

    private func hosted<Content: View>(
        motion: MotionPreference? = nil, direction: LayoutDirection = .leftToRight,
        @ViewBuilder _ content: () -> Content
    ) -> HostedView {
        HostedView(
            AcmeTheme(colorScheme: .light, motion: motion) { content().frame(width: 200) }
                .environment(\.layoutDirection, direction),
            width: 240, height: 400)
    }

    // MARK: ProgressBar

    /// Where the parts of a bar that are two fifths of its width are on the screen now, in the
    /// middle of an animation as well.
    private func parts(in hosted: HostedView) -> [CGFloat] {
        func collect(_ layer: CALayer, from x: CGFloat) -> [CGFloat] {
            let shown = layer.presentation() ?? layer
            let left = x + shown.frame.minX
            let own = abs(shown.frame.width - 80) < 1 ? [left] : []
            return own + (layer.sublayers ?? []).flatMap { collect($0, from: left - shown.bounds.minX) }
        }
        return collect(hosted.window.layer, from: 0)
    }

    private func passes(_ hosted: HostedView) -> [CGFloat] {
        (0..<8).compactMap { _ in
            hosted.settle(0.06)
            return parts(in: hosted).first
        }
    }

    /// Whether the part goes on from one look to the next, but for where it starts again.
    private func moves(_ looks: [CGFloat], by ahead: CGFloat) -> Bool {
        let back = zip(looks, looks.dropFirst()).filter { ahead * ($1 - $0) < 0 }
        return back.count <= 1 && Set(looks).count > 3
    }

    // behavior: ProgressBar.showsUnknownLength
    func testWithoutAValueAPartOfTheBarGoesAcrossItAndNoPercentageIsSaid() throws {
        let known = hosted { AcmeProgressBar(value: 0.6, label: "Upload") }
        XCTAssertEqual(known.element("Upload")?.accessibilityValue, "60%")
        XCTAssertEqual(parts(in: known), [])

        let search = hosted { AcmeProgressBar(label: "Search") }
        let bar = try XCTUnwrap(search.element("Search"))
        XCTAssertFalse(bar.accessibilityValue?.contains("%") ?? false, bar.accessibilityValue ?? "")
        let looks = passes(search)
        XCTAssertEqual(looks.count, 8)
        XCTAssertTrue(moves(looks, by: 1), "\(looks)")

        let mirrored = passes(hosted(direction: .rightToLeft) { AcmeProgressBar(label: "Search") })
        XCTAssertTrue(moves(mirrored, by: -1), "\(mirrored)")
    }

    func testWithLessMotionTheWholeBarHasAPalerFill() throws {
        let still = hosted(motion: .reduced) { AcmeProgressBar(label: "Search") }
        XCTAssertEqual(parts(in: still), [])
        let pixels = try XCTUnwrap(still.image(of: still.window.bounds).flatMap(Pixels.init))
        // The bar is in the middle of the window, 200 points wide.
        let bar = (30..<210).map { pixels[$0, pixels.height / 2] }
        XCTAssertEqual(Set(bar).count, 1)
        XCTAssertFalse(Pixels.near(bar[0], UIColor(colors.progressFill)))
        XCTAssertFalse(Pixels.near(bar[0], UIColor(colors.progressTrack)))
        XCTAssertFalse(Pixels.near(bar[0], .white))
    }

    // MARK: FileUpload

    // behavior: FileUpload.showsUploads
    func testEachFileShowsHowFarItsUploadIsThatItIsThereOrWhatWentWrong() throws {
        let hosted = hosted { UploadsOnScreen() }
        /// The bar named by a file, since the file's name is read before it.
        func bar(_ name: String) -> NSObject? {
            hosted.elements.first {
                $0.accessibilityLabel == name && $0.accessibilityTraits.contains(.updatesFrequently)
            }
        }
        XCTAssertNotNil(bar("report.pdf"))
        XCTAssertFalse(bar("report.pdf")?.accessibilityValue?.contains("%") ?? false)
        XCTAssertEqual(bar("chart.png")?.accessibilityValue, "40%")

        // The row is the one it was, and so assistive technology stays in it.
        let remove = try XCTUnwrap(hosted.element("Remove report.pdf"))
        try hosted.press("Go on")
        XCTAssertTrue(hosted.element("Remove report.pdf") === remove)
        XCTAssertEqual(bar("report.pdf")?.accessibilityValue, "25%")
        XCTAssertNil(bar("chart.png"))
        XCTAssertNotNil(hosted.element("The server is full."))

        try hosted.press("Go on")
        XCTAssertNil(bar("report.pdf"))
        XCTAssertNotNil(hosted.element("Success"))
        XCTAssertNotNil(hosted.element("Error"))
        // The person takes the file out as any other.
        try hosted.press("Remove chart.png")
        XCTAssertNil(hosted.element("chart.png"))
        XCTAssertNotNil(hosted.element("report.pdf"))
    }

    // MARK: Toast

    /// What is drawn before the message of the toast, in points of the window: the tones whose
    /// color is in it, and its shape.
    private struct Mark: Equatable {
        var tones: [ToastTone] = []
        var shape: Set<SIMD2<Int>> = []
    }

    private func mark(in hosted: HostedView, before message: String) throws -> Mark {
        let text = try XCTUnwrap(hosted.element(message)).accessibilityFrame
        let frame = CGRect(x: 0, y: text.minY - 10, width: text.minX, height: text.height + 20).integral
        let pixels = try XCTUnwrap(hosted.image(of: frame).flatMap(Pixels.init))
        let tones: [(ToastTone, Color)] = [
            (.info, colors.toastInfo), (.success, colors.toastSuccess), (.warning, colors.toastWarning),
            (.danger, colors.toastDanger),
        ]
        var mark = Mark()
        for (tone, color) in tones {
            let own = UIColor(color)
            let columns = pixels.columns(rows: 0..<pixels.height) { Pixels.near($0, own) }
            guard let end = columns.last else { continue }
            mark.tones.append(tone)
            // What the mark's strokes cover at all.
            for y in 0..<pixels.height {
                for x in (columns.first ?? end)...end where pixels[x, y].max() > 0.4 {
                    mark.shape.insert(SIMD2(x, y))
                }
            }
        }
        return mark
    }

    // behavior: Toast.marksTone
    func testEachToneOfAToastPutsAMarkOfItsOwnBeforeTheMessage() throws {
        let plain = hosted { AcmeToast(open: .constant(true), message: "Saved", duration: 0) }
        XCTAssertEqual(try mark(in: plain, before: "Saved"), Mark())
        var shapes: Set<Set<SIMD2<Int>>> = []
        for tone in ToastTone.allCases where tone != .neutral {
            let hosted = hosted { AcmeToast(open: .constant(true), message: "Saved", tone: tone, duration: 0) }
            let mark = try mark(in: hosted, before: "Saved")
            XCTAssertEqual(mark.tones, [tone])
            // Assistive technology reads the message alone.
            XCTAssertEqual(hosted.elements.map(\.accessibilityLabel), ["Saved"])
            shapes.insert(mark.shape)
        }
        XCTAssertEqual(shapes.count, 4)
    }

    func testAQueuedToastHasItsOwnToneAndNotTheOneAppsGiveToasts() throws {
        func queued(_ toast: ToastEntry) throws -> [ToastTone] {
            let hosted = hosted {
                AcmeDefaults(ComponentDefaults(toast: ToastDefaults(tone: .info))) {
                    AcmeToastQueue(toasts: [toast]) { _ in }
                }
            }
            return try mark(in: hosted, before: toast.message).tones
        }
        XCTAssertEqual(try queued(ToastEntry(message: "Not sent", tone: .danger, duration: 0)), [.danger])
        XCTAssertEqual(try queued(ToastEntry(message: "Moved", duration: 0)), [])
    }
}

private struct UploadsOnScreen: View {
    @State private var files = [
        UploadFile(name: "report.pdf", size: 120, status: .uploading),
        UploadFile(name: "chart.png", size: 60, status: .uploading, progress: 0.4),
    ]
    @State private var step = 0

    var body: some View {
        VStack {
            AcmeFileUpload(label: "Documents", files: $files, multiple: true)
            AcmeButton("Go on") {
                step += 1
                if step == 1 {
                    files[0].progress = 0.25
                    files[1].status = .failed
                    files[1].error = "The server is full."
                } else {
                    files[0].status = .uploaded
                    files[1].error = nil
                }
            }
        }
    }
}
