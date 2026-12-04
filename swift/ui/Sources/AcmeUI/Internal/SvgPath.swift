import CoreGraphics
import Foundation
import SwiftUI
import os

/// Parses SVG path `d` strings into CoreGraphics paths on the 24x24 icon grid.
/// Covers the full SVG path grammar (`M/m L/l H/h V/v C/c S/s Q/q T/t A/a Z/z`).
public enum SvgPathParser {
    // CGPath returned by CGMutablePath.copy() is immutable and safe to share across threads.
    private struct ImmutablePath: @unchecked Sendable {
        let path: CGPath
    }

    private static let cache = OSAllocatedUnfairLock(initialState: [IconName: [ImmutablePath]]())

    public static func paths(for icon: IconName) -> [CGPath] {
        let boxed: [ImmutablePath] = cache.withLock { store in
            if let existing = store[icon] {
                return existing
            }
            let parsed = icon.paths.compactMap { try? parse($0) }.map(ImmutablePath.init)
            store[icon] = parsed
            return parsed
        }
        return boxed.map(\.path)
    }

    public static func parse(_ data: String) throws -> CGPath {
        let path = CGMutablePath()
        var reader = Reader(data)
        var command: Character = "\0"
        var current = CGPoint.zero
        var start = CGPoint.zero
        var lastControl: CGPoint?
        var lastCommand: Character = "\0"

        while reader.skipSeparators() {
            if reader.atCommand {
                command = reader.readCommand()
            }
            guard command != "\0" else {
                throw SvgPathError.missingCommand(data)
            }
            let relative = command.isLowercase
            let upper = Character(command.uppercased())

            func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
                relative ? CGPoint(x: current.x + x, y: current.y + y) : CGPoint(x: x, y: y)
            }

            switch upper {
            case "M":
                let x = try reader.readNumber()
                let y = try reader.readNumber()
                current = point(x, y)
                start = current
                path.move(to: current)
                command = relative ? "l" : "L"
                lastControl = nil
            case "L":
                let x = try reader.readNumber()
                let y = try reader.readNumber()
                current = point(x, y)
                path.addLine(to: current)
                lastControl = nil
            case "H":
                let x = try reader.readNumber()
                current = CGPoint(x: relative ? current.x + x : x, y: current.y)
                path.addLine(to: current)
                lastControl = nil
            case "V":
                let y = try reader.readNumber()
                current = CGPoint(x: current.x, y: relative ? current.y + y : y)
                path.addLine(to: current)
                lastControl = nil
            case "C":
                let c1 = point(try reader.readNumber(), try reader.readNumber())
                let c2 = point(try reader.readNumber(), try reader.readNumber())
                let end = point(try reader.readNumber(), try reader.readNumber())
                path.addCurve(to: end, control1: c1, control2: c2)
                lastControl = c2
                current = end
            case "S":
                let c1: CGPoint
                if (lastCommand == "C" || lastCommand == "S"), let prev = lastControl {
                    c1 = CGPoint(x: 2 * current.x - prev.x, y: 2 * current.y - prev.y)
                } else {
                    c1 = current
                }
                let c2 = point(try reader.readNumber(), try reader.readNumber())
                let end = point(try reader.readNumber(), try reader.readNumber())
                path.addCurve(to: end, control1: c1, control2: c2)
                lastControl = c2
                current = end
            case "Q":
                let ctrl = point(try reader.readNumber(), try reader.readNumber())
                let end = point(try reader.readNumber(), try reader.readNumber())
                path.addQuadCurve(to: end, control: ctrl)
                lastControl = ctrl
                current = end
            case "T":
                let ctrl: CGPoint
                if (lastCommand == "Q" || lastCommand == "T"), let prev = lastControl {
                    ctrl = CGPoint(x: 2 * current.x - prev.x, y: 2 * current.y - prev.y)
                } else {
                    ctrl = current
                }
                let end = point(try reader.readNumber(), try reader.readNumber())
                path.addQuadCurve(to: end, control: ctrl)
                lastControl = ctrl
                current = end
            case "A":
                let rx = try reader.readNumber()
                let ry = try reader.readNumber()
                let rotation = try reader.readNumber()
                let largeArc = try reader.readFlag()
                let sweep = try reader.readFlag()
                let end = point(try reader.readNumber(), try reader.readNumber())
                addSvgArc(
                    to: path,
                    from: current,
                    to: end,
                    rx: rx,
                    ry: ry,
                    xAxisRotationDegrees: rotation,
                    largeArc: largeArc,
                    sweep: sweep
                )
                current = end
                lastControl = nil
            case "Z":
                command = "\0"
                path.closeSubpath()
                current = start
                lastControl = nil
            default:
                throw SvgPathError.unknownCommand(command, data)
            }
            lastCommand = upper
        }

        return path.copy() ?? path
    }

    /// Converts an SVG endpoint-parameterized elliptical arc into cubic Bézier segments per W3C SVG 1.1 F.6.
    private static func addSvgArc(
        to path: CGMutablePath,
        from start: CGPoint,
        to end: CGPoint,
        rx rawRx: CGFloat,
        ry rawRy: CGFloat,
        xAxisRotationDegrees: CGFloat,
        largeArc: Bool,
        sweep: Bool
    ) {
        if start == end { return }
        var rx = abs(rawRx)
        var ry = abs(rawRy)
        if rx < 1e-6 || ry < 1e-6 {
            path.addLine(to: end)
            return
        }

        let phi = xAxisRotationDegrees * .pi / 180
        let cosPhi = cos(phi)
        let sinPhi = sin(phi)

        let dx2 = (start.x - end.x) / 2
        let dy2 = (start.y - end.y) / 2
        let x1p = cosPhi * dx2 + sinPhi * dy2
        let y1p = -sinPhi * dx2 + cosPhi * dy2

        let lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
        if lambda > 1 {
            let scale = sqrt(lambda)
            rx *= scale
            ry *= scale
        }

        let rx2 = rx * rx
        let ry2 = ry * ry
        let x1p2 = x1p * x1p
        let y1p2 = y1p * y1p
        let num = max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2)
        let den = rx2 * y1p2 + ry2 * x1p2
        let factor = (largeArc == sweep ? -1.0 : 1.0) * sqrt(den > 0 ? num / den : 0)

        let cxp = factor * (rx * y1p / ry)
        let cyp = factor * (-ry * x1p / rx)

        let cx = cosPhi * cxp - sinPhi * cyp + (start.x + end.x) / 2
        let cy = sinPhi * cxp + cosPhi * cyp + (start.y + end.y) / 2

        func angleBetween(_ ux: CGFloat, _ uy: CGFloat, _ vx: CGFloat, _ vy: CGFloat) -> CGFloat {
            let dot = ux * vx + uy * vy
            let mag = sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy))
            let cosVal = max(-1, min(1, mag > 0 ? dot / mag : 1))
            let sign: CGFloat = (ux * vy - uy * vx) < 0 ? -1 : 1
            return sign * acos(cosVal)
        }

        let ux = (x1p - cxp) / rx
        let uy = (y1p - cyp) / ry
        let vx = (-x1p - cxp) / rx
        let vy = (-y1p - cyp) / ry

        let theta1 = angleBetween(1, 0, ux, uy)
        var dTheta = angleBetween(ux, uy, vx, vy)
        if !sweep && dTheta > 0 {
            dTheta -= 2 * .pi
        } else if sweep && dTheta < 0 {
            dTheta += 2 * .pi
        }

        let segments = max(1, Int(ceil(abs(dTheta) / (.pi / 2))))
        let delta = dTheta / CGFloat(segments)
        let t = (4.0 / 3.0) * tan(delta / 4.0)

        func mapPoint(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(
                x: cosPhi * (rx * x) - sinPhi * (ry * y) + cx,
                y: sinPhi * (rx * x) + cosPhi * (ry * y) + cy
            )
        }

        var angle = theta1
        for _ in 0..<segments {
            let nextAngle = angle + delta
            let cos1 = cos(angle)
            let sin1 = sin(angle)
            let cos2 = cos(nextAngle)
            let sin2 = sin(nextAngle)

            let cp1 = mapPoint(cos1 - t * sin1, sin1 + t * cos1)
            let cp2 = mapPoint(cos2 + t * sin2, sin2 - t * cos2)
            let segEnd = mapPoint(cos2, sin2)
            path.addCurve(to: segEnd, control1: cp1, control2: cp2)
            angle = nextAngle
        }
    }
}

public enum SvgPathError: Error, Sendable {
    case missingCommand(String)
    case unknownCommand(Character, String)
    case expectedNumber(String, Int)
    case expectedFlag(String, Int)
}

private struct Reader {
    private let chars: [Character]
    private var index = 0
    private let source: String

    init(_ text: String) {
        self.source = text
        self.chars = Array(text)
    }

    mutating func skipSeparators() -> Bool {
        while index < chars.count {
            let ch = chars[index]
            if ch == " " || ch == "," || ch == "\n" || ch == "\t" || ch == "\r" {
                index += 1
            } else {
                break
            }
        }
        return index < chars.count
    }

    var atCommand: Bool {
        guard index < chars.count else { return false }
        return "MmLlHhVvCcSsQqTtAaZz".contains(chars[index])
    }

    mutating func readCommand() -> Character {
        let ch = chars[index]
        index += 1
        return ch
    }

    mutating func readFlag() throws -> Bool {
        guard skipSeparators() else {
            throw SvgPathError.expectedFlag(source, index)
        }
        let ch = chars[index]
        if ch == "0" || ch == "1" {
            index += 1
            return ch == "1"
        }
        throw SvgPathError.expectedFlag(source, index)
    }

    mutating func readNumber() throws -> CGFloat {
        guard skipSeparators() else {
            throw SvgPathError.expectedNumber(source, index)
        }
        let start = index
        if index < chars.count && (chars[index] == "+" || chars[index] == "-") {
            index += 1
        }
        var hasDigits = false
        while index < chars.count && chars[index].isASCII && chars[index].isNumber {
            index += 1
            hasDigits = true
        }
        if index < chars.count && chars[index] == "." {
            index += 1
            while index < chars.count && chars[index].isASCII && chars[index].isNumber {
                index += 1
                hasDigits = true
            }
        }
        if !hasDigits {
            throw SvgPathError.expectedNumber(source, start)
        }
        if index < chars.count && (chars[index] == "e" || chars[index] == "E") {
            let expStart = index
            index += 1
            if index < chars.count && (chars[index] == "+" || chars[index] == "-") {
                index += 1
            }
            var expDigits = false
            while index < chars.count && chars[index].isASCII && chars[index].isNumber {
                index += 1
                expDigits = true
            }
            if !expDigits {
                index = expStart
            }
        }
        let token = String(chars[start..<index])
        guard let value = Double(token) else {
            throw SvgPathError.expectedNumber(source, start)
        }
        return CGFloat(value)
    }
}
