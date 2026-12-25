@testable import AcmeUI
import SwiftUI
import UIKit
import UniformTypeIdentifiers
import XCTest

final class ComponentTests: XCTestCase {
    func testEveryIconParsesIntoNonEmptyPaths() throws {
        XCTAssertGreaterThan(IconName.allCases.count, 100)
        for icon in IconName.allCases {
            XCTAssertFalse(icon.paths.isEmpty, "\(icon.rawValue) has no SVG paths")
            for data in icon.paths {
                let parsed = try SvgPathParser.parse(data)
                XCTAssertFalse(parsed.isEmpty, "\(icon.rawValue) produced an empty CGPath")
            }
        }
    }

    func testCalendarDateArithmeticAndFormatting() {
        let dec = CalendarDate(year: 2026, month: 12, day: 15)
        XCTAssertEqual(dec.isoString, "2026-12-15")
        XCTAssertEqual(dec.addingMonths(1), CalendarDate(year: 2027, month: 1, day: 1))
        XCTAssertEqual(dec.addingMonths(-1), CalendarDate(year: 2026, month: 11, day: 1))
        XCTAssertEqual(CalendarDate.daysInMonth(year: 2024, month: 2), 29)
        XCTAssertEqual(CalendarDate.daysInMonth(year: 2026, month: 2), 28)

        let range = CalendarDateRange(
            start: CalendarDate(year: 2026, month: 12, day: 19),
            end: CalendarDate(year: 2026, month: 12, day: 15)
        )
        XCTAssertEqual(range.start, CalendarDate(year: 2026, month: 12, day: 15))
        XCTAssertEqual(range.end, CalendarDate(year: 2026, month: 12, day: 19))
        XCTAssertEqual(range.dayCount, 5)
    }

    func testCodeBlockLinesKeepTheirIdentityWhileCodeStreamsIn() {
        let before = AcmeCodeBlock.lines(of: "let a = 1\nlet b")
        let after = AcmeCodeBlock.lines(of: "let a = 1\nlet b = 2\n")
        XCTAssertEqual(after.map(\.text), ["let a = 1", "let b = 2", ""])
        XCTAssertEqual(after.prefix(2).map(\.id), before.map(\.id))
        XCTAssertEqual(Set(after.map(\.id)).count, 3)
    }

    func testTimeOfDayStepsRespectBoundsAndInterval() {
        let steps = TimeOfDay.steps(
            min: TimeOfDay(hour: 9, minute: 0),
            max: TimeOfDay(hour: 11, minute: 0),
            step: 30
        )
        XCTAssertEqual(steps.count, 5)
        XCTAssertEqual(steps.first?.formatted24, "09:00")
        XCTAssertEqual(steps.last?.formatted24, "11:00")
        XCTAssertEqual(TimeOfDay(hour: 0, minute: 15).formatted12, "12:15 AM")
        XCTAssertEqual(TimeOfDay(hour: 13, minute: 5).formatted12, "1:05 PM")
    }

    func testFormatFileSizeAndUploadFileValidation() {
        XCTAssertEqual(formatFileSize(-10), "0 B")
        XCTAssertEqual(formatFileSize(0), "0 B")
        XCTAssertEqual(formatFileSize(512), "512 B")
        XCTAssertEqual(formatFileSize(1024), "1 KB")
        XCTAssertEqual(formatFileSize(1536), "1.5 KB")
        XCTAssertEqual(formatFileSize(245_760), "240 KB")
        XCTAssertEqual(formatFileSize(1_572_864), "1.5 MB")
        XCTAssertEqual(formatFileSize(10 * 1024 * 1024), "10 MB")
        XCTAssertEqual(formatFileSize(1024 * 1024 * 1024), "1 GB")

        let pdf = UploadFile(id: "1", name: "Spec.PDF", size: 2048, type: "application/pdf")
        let png = UploadFile(id: "2", name: "photo.png", size: 4096, type: "image/png")
        let big = UploadFile(id: "3", name: "large.png", size: 9_000_000, type: "image/png")
        let txt = UploadFile(id: "4", name: "notes.txt", size: 100, type: "text/plain")

        XCTAssertTrue(AcmeFileUpload.matchesAccept(pdf, accept: ".pdf, image/*"))
        XCTAssertTrue(AcmeFileUpload.matchesAccept(png, accept: ".pdf, image/*"))
        XCTAssertFalse(AcmeFileUpload.matchesAccept(txt, accept: ".pdf, image/*"))
        XCTAssertTrue(AcmeFileUpload.matchesAccept(txt, accept: nil))

        let single = AcmeFileUpload.mergeFiles(
            current: [pdf],
            incoming: [png, txt],
            multiple: false,
            maxFiles: nil,
            maxFileSize: nil,
            accept: "image/*"
        )
        XCTAssertEqual(single, [png])

        let multi = AcmeFileUpload.mergeFiles(
            current: [pdf],
            incoming: [pdf, png, big, txt],
            multiple: true,
            maxFiles: 2,
            maxFileSize: 5_000_000,
            accept: ".pdf,image/*"
        )
        XCTAssertEqual(multi, [pdf, png])

        XCTAssertTrue(AcmeFileUpload.allowedContentTypes(for: ".pdf,image/*").contains(.image))
        XCTAssertEqual(AcmeFileUpload.allowedContentTypes(for: nil), [.item])
    }

    /// The device has the table of extensions: `NEEDS_DEVICE` of `swift/scripts/run.ts` names this.
    func testFileTypesAreInferredFromExtensions() {
        // Extension-inferred MIME fallback when `UploadFile.type` is omitted.
        let inferredPng = UploadFile(id: "5", name: "photo.png")
        let inferredUpperJpg = UploadFile(id: "6", name: "PHOTO.JPG")
        let inferredPdf = UploadFile(id: "7", name: "spec.pdf")
        let inferredTxt = UploadFile(id: "8", name: "notes.txt")
        let noExt = UploadFile(id: "9", name: "README")
        XCTAssertTrue(AcmeFileUpload.matchesAccept(inferredPng, accept: "image/*"))
        XCTAssertTrue(AcmeFileUpload.matchesAccept(inferredUpperJpg, accept: "image/*"))
        XCTAssertTrue(AcmeFileUpload.matchesAccept(inferredPng, accept: "image/png"))
        XCTAssertTrue(AcmeFileUpload.matchesAccept(inferredPdf, accept: "application/pdf"))
        XCTAssertFalse(AcmeFileUpload.matchesAccept(inferredTxt, accept: "image/*"))
        XCTAssertFalse(AcmeFileUpload.matchesAccept(noExt, accept: "image/*"))
        XCTAssertTrue(AcmeFileUpload.matchesAccept(noExt, accept: "*/*"))
        XCTAssertTrue(AcmeFileUpload.allowedContentTypes(for: ".pdf,image/*").contains(.pdf))
    }

    func testRangeSliderClampingAndNearestThumbSelection() {
        XCTAssertEqual(AcmeSlider.clampRange(-10...150, min: 0, max: 100, step: 5), 0...100)
        XCTAssertEqual(AcmeSlider.updateLower(90, in: 20...60, min: 0, max: 100, step: 5), 60...60)
        XCTAssertEqual(AcmeSlider.updateUpper(10, in: 20...60, min: 0, max: 100, step: 5), 20...20)
        XCTAssertEqual(AcmeSlider.updateLower(23, in: 20...60, min: 0, max: 100, step: 5), 25...60)
        XCTAssertEqual(AcmeSlider.updateUpper(78, in: 20...60, min: 0, max: 100, step: 5), 20...80)

        XCTAssertEqual(AcmeSlider.pickThumb(for: 22, in: 20...80, min: 0, max: 100), .lower)
        XCTAssertEqual(AcmeSlider.pickThumb(for: 75, in: 20...80, min: 0, max: 100), .upper)
        XCTAssertEqual(AcmeSlider.pickThumb(for: 40, in: 50...50, min: 0, max: 100), .lower)
        XCTAssertEqual(AcmeSlider.pickThumb(for: 60, in: 50...50, min: 0, max: 100), .upper)
        // Mid-track exact overlap defers locking until a drag delta moves away from the shared value.
        XCTAssertNil(AcmeSlider.pickThumb(for: 50, in: 50...50, min: 0, max: 100))

        // Overlapping at `(max, max)` unlocks `.lower` so dragging back down separates the thumbs.
        XCTAssertEqual(AcmeSlider.pickThumb(for: 100, in: 100...100, min: 0, max: 100), .lower)
        XCTAssertEqual(AcmeSlider.pickThumb(for: 105, in: 100...100, min: 0, max: 100), .lower)
        XCTAssertEqual(AcmeSlider.updateLower(80, in: 100...100, min: 0, max: 100, step: 5), 80...100)

        // Overlapping at `(min, min)` unlocks `.upper`.
        XCTAssertEqual(AcmeSlider.pickThumb(for: 0, in: 0...0, min: 0, max: 100), .upper)
        XCTAssertEqual(AcmeSlider.pickThumb(for: -5, in: 0...0, min: 0, max: 100), .upper)
        XCTAssertEqual(AcmeSlider.updateUpper(20, in: 0...0, min: 0, max: 100, step: 5), 0...20)
    }

    func testSliderEdgeCasesAndRtlDragFraction() {
        // `min == max` and inverted bounds resolve cleanly without division by zero.
        XCTAssertEqual(AcmeSlider.fraction(50, min: 50, max: 50), 0)
        XCTAssertEqual(AcmeSlider.fraction(50, min: 60, max: 50), 0)
        XCTAssertEqual(AcmeSlider.quantize(75, min: 50, max: 50, step: 5), 50)
        XCTAssertEqual(AcmeSlider.clampRange(20...80, min: 50, max: 50, step: 5), 50...50)
        XCTAssertNil(AcmeSlider.pickThumb(for: 50, in: 50...50, min: 50, max: 50))

        // Non-finite inputs (`NaN`, `infinity`) stay finite and deterministic.
        XCTAssertEqual(AcmeSlider.fraction(.nan, min: 0, max: 100), 0)
        XCTAssertEqual(AcmeSlider.fraction(.infinity, min: 0, max: 100), 0)
        XCTAssertEqual(AcmeSlider.quantize(.nan, min: 10, max: 100, step: 5), 10)
        XCTAssertEqual(AcmeSlider.quantize(.infinity, min: 10, max: 100, step: 5), 10)
        XCTAssertNil(AcmeSlider.pickThumb(for: .nan, in: 20...80, min: 0, max: 100))
        XCTAssertEqual(AcmeSlider.updateLower(.nan, in: 20...60, min: 0, max: 100, step: 5), 20...60)
        XCTAssertEqual(AcmeSlider.updateUpper(.nan, in: 20...60, min: 0, max: 100, step: 5), 20...60)
        XCTAssertEqual(AcmeSlider.formatValue(.nan, step: 1), "0")

        // LTR vs RTL drag fraction math across a 224pt track with a 24pt thumb (`usable = 200`).
        XCTAssertEqual(
            AcmeSlider.dragFraction(locationX: 12, width: 224, thumbSize: 24, layoutDirection: .leftToRight),
            0.0,
            accuracy: 1e-9
        )
        XCTAssertEqual(
            AcmeSlider.dragFraction(locationX: 12, width: 224, thumbSize: 24, layoutDirection: .rightToLeft),
            1.0,
            accuracy: 1e-9
        )
        XCTAssertEqual(
            AcmeSlider.dragFraction(locationX: 212, width: 224, thumbSize: 24, layoutDirection: .leftToRight),
            1.0,
            accuracy: 1e-9
        )
        XCTAssertEqual(
            AcmeSlider.dragFraction(locationX: 212, width: 224, thumbSize: 24, layoutDirection: .rightToLeft),
            0.0,
            accuracy: 1e-9
        )
        XCTAssertEqual(
            AcmeSlider.dragFraction(locationX: 62, width: 224, thumbSize: 24, layoutDirection: .leftToRight),
            0.25,
            accuracy: 1e-9
        )
        XCTAssertEqual(
            AcmeSlider.dragFraction(locationX: 62, width: 224, thumbSize: 24, layoutDirection: .rightToLeft),
            0.75,
            accuracy: 1e-9
        )
        XCTAssertEqual(
            AcmeSlider.dragFraction(locationX: .nan, width: 224, thumbSize: 24, layoutDirection: .rightToLeft),
            0.0
        )
    }

    func testToggleGroupOrderingAndSingleDeselection() {
        let options = [
            ToggleGroupOption(value: "a", label: "A"),
            ToggleGroupOption(value: "b", label: "B"),
            ToggleGroupOption(value: "c", label: "C"),
        ]
        XCTAssertEqual(
            AcmeToggleGroup.toggled("b", in: [], options: options, multiple: false),
            ["b"]
        )
        XCTAssertEqual(
            AcmeToggleGroup.toggled("b", in: ["b"], options: options, multiple: false),
            []
        )
        XCTAssertEqual(
            AcmeToggleGroup.toggled("c", in: ["b"], options: options, multiple: false),
            ["c"]
        )
        XCTAssertEqual(
            AcmeToggleGroup.toggled("a", in: ["c"], options: options, multiple: true),
            ["a", "c"]
        )
        XCTAssertEqual(
            AcmeToggleGroup.toggled("b", in: ["c", "a"], options: options, multiple: true),
            ["a", "b", "c"]
        )
        XCTAssertEqual(
            AcmeToggleGroup.toggled("b", in: ["a", "b", "c"], options: options, multiple: true),
            ["a", "c"]
        )
    }

    func testComboboxMultipleOrderingAndPrefixFilter() {
        let options = [
            SelectOption(value: "seoul", label: "Seoul"),
            SelectOption(value: "sao", label: "São Paulo"),
            SelectOption(value: "busan", label: "Busan"),
            SelectOption(value: "tokyo", label: "Tokyo"),
        ]
        let afterFirst = AcmeCombobox.toggled("tokyo", in: [], options: options)
        let afterSecond = AcmeCombobox.toggled("seoul", in: afterFirst, options: options)
        XCTAssertEqual(afterSecond, ["seoul", "tokyo"])
        XCTAssertEqual(AcmeCombobox.toggled("seoul", in: afterSecond, options: options), ["tokyo"])
        XCTAssertEqual(
            AcmeCombobox.removing("busan", from: ["tokyo", "busan", "seoul", "tokyo"], options: options),
            ["seoul", "tokyo"]
        )

        let matches = AcmeCombobox.filterOptions(options, query: "sao")
        XCTAssertEqual(matches.map(\.value), ["sao"])

        let sMatches = AcmeCombobox.filterOptions(options, query: "s")
        XCTAssertEqual(sMatches.map(\.value), ["seoul", "sao", "busan"])
    }

    func testProgressRingClampingAndPercentage() {
        XCTAssertEqual(AcmeProgressRing.clampedFraction(-0.5), 0)
        XCTAssertEqual(AcmeProgressRing.clampedFraction(1.8), 1)
        XCTAssertEqual(AcmeProgressRing.clampedFraction(.nan), 0)
        XCTAssertEqual(AcmeProgressRing.percent(for: 0.676), 68)
    }

    @MainActor
    func testTier2ViewsMeasureFiniteIntrinsicHeights() {
        let stack = AcmeTheme {
            VStack(alignment: .leading, spacing: 12) {
                AcmeProgressRing(value: 0.5, label: "Progress", size: .md, showValue: true)
                AcmeToggleGroup(
                    label: "Format",
                    options: [
                        ToggleGroupOption(value: "a", label: "A", icon: .star),
                        ToggleGroupOption(value: "b", label: "B"),
                    ],
                    values: .constant(["a"])
                )
                AcmeSlider(label: "Range", values: .constant(20...80), min: 0, max: 100, step: 5, showValue: true)
                AcmeCombobox(
                    label: "Cities",
                    options: [
                        SelectOption(value: "seoul", label: "Seoul"),
                        SelectOption(value: "tokyo", label: "Tokyo"),
                    ],
                    values: .constant(["seoul", "tokyo"])
                )
                AcmeTextField(label: "Secret", value: .constant("pass"), secure: true)
                AcmeFileUpload(
                    label: "Docs",
                    files: .constant([UploadFile(id: "1", name: "a.pdf", size: 1024)])
                )
            }
            .padding(16)
        }

        let host = UIHostingController(rootView: stack)
        let size = host.sizeThatFits(in: CGSize(width: 390, height: CGFloat.greatestFiniteMagnitude))
        XCTAssertGreaterThan(size.height, 200)
        XCTAssertLessThan(size.height, 1200)

        let longTagCombobox = AcmeTheme {
            AcmeCombobox(
                label: "Long",
                options: [
                    SelectOption(
                        value: "long",
                        label: "An extraordinarily long option label that should truncate instead of overflowing"
                    ),
                ],
                values: .constant(["long"])
            )
            .padding(16)
        }
        let longHost = UIHostingController(rootView: longTagCombobox)
        let longSize = longHost.sizeThatFits(in: CGSize(width: 240, height: CGFloat.greatestFiniteMagnitude))
        XCTAssertLessThanOrEqual(longSize.width, 240.5)
    }
}
