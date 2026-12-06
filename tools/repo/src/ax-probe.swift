#!/usr/bin/env swift
// Dumps the live macOS NSAccessibility (AXUIElement) tree of a running desktop window as JSON.
// Used by `tools/repo/src/ax-probe.ts` to inspect GPUI, Compose desktop, Electron, and Tauri
// accessibility bridges before and during VoiceOver listening passes.

import AppKit
import ApplicationServices
import Foundation

struct ProbeOptions {
    var pid: pid_t?
    var appName: String?
    var maxDepth: Int = 16
}

struct AxNode: Encodable {
    let role: String
    let subrole: String?
    let title: String?
    let description: String?
    let value: String?
    let help: String?
    let enabled: Bool?
    let focused: Bool?
    let expanded: Bool?
    let modal: Bool?
    let selected: Bool?
    let children: [AxNode]
}

struct ProbeOutput: Encodable {
    let pid: Int32
    let appName: String
    let windowTitle: String?
    let root: AxNode
}

func stderr(_ message: String) {
    FileHandle.standardError.write(Data((message + "\n").utf8))
}

func parseOptions(_ args: [String]) -> ProbeOptions {
    var options = ProbeOptions()
    var index = 1
    while index < args.count {
        let arg = args[index]
        switch arg {
        case "--pid":
            index += 1
            if index < args.count, let parsed = Int32(args[index]) {
                options.pid = parsed
            } else {
                stderr("ax-probe.swift: --pid requires an integer process id")
                exit(1)
            }
        case "--app":
            index += 1
            if index < args.count {
                options.appName = args[index]
            } else {
                stderr("ax-probe.swift: --app requires an application name")
                exit(1)
            }
        case "--max-depth":
            index += 1
            if index < args.count, let parsed = Int(args[index]), parsed > 0 {
                options.maxDepth = parsed
            } else {
                stderr("ax-probe.swift: --max-depth requires a positive integer")
                exit(1)
            }
        default:
            stderr("ax-probe.swift: unknown argument \(arg)")
            exit(1)
        }
        index += 1
    }
    if options.pid == nil && options.appName == nil {
        stderr("Usage: swift ax-probe.swift (--pid <pid> | --app <name>) [--max-depth <n>]")
        exit(1)
    }
    return options
}

func resolveApplication(_ options: ProbeOptions) -> NSRunningApplication {
    if let pid = options.pid {
        guard let app = NSRunningApplication(processIdentifier: pid) else {
            stderr("ax-probe.swift: no running application found for pid \(pid)")
            exit(1)
        }
        return app
    }
    let query = (options.appName ?? "").lowercased()
    let matches = NSWorkspace.shared.runningApplications.filter { app in
        let localized = app.localizedName?.lowercased() ?? ""
        let exec = app.executableURL?.lastPathComponent.lowercased() ?? ""
        let bundle = app.bundleIdentifier?.lowercased() ?? ""
        return localized == query || exec == query || bundle == query
            || localized.contains(query) || exec.contains(query)
    }
    guard let app = matches.first(where: { $0.activationPolicy == .regular }) ?? matches.first else {
        stderr("ax-probe.swift: no running application matching '\(options.appName ?? "")'")
        exit(1)
    }
    return app
}

func copyAttr(_ element: AXUIElement, _ attr: String) -> CFTypeRef? {
    var value: CFTypeRef?
    let status = AXUIElementCopyAttributeValue(element, attr as CFString, &value)
    return status == .success ? value : nil
}

func stringAttr(_ element: AXUIElement, _ attr: String, limit: Int = 160) -> String? {
    guard let raw = copyAttr(element, attr) else { return nil }
    let text: String
    if let str = raw as? String {
        text = str
    } else if let num = raw as? NSNumber {
        text = num.stringValue
    } else {
        return nil
    }
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmed.isEmpty { return nil }
    if trimmed.count > limit {
        return String(trimmed.prefix(limit)) + "…"
    }
    return trimmed
}

func boolAttr(_ element: AXUIElement, _ attr: String) -> Bool? {
    guard let raw = copyAttr(element, attr) else { return nil }
    if let boolVal = raw as? Bool { return boolVal }
    if let num = raw as? NSNumber { return num.boolValue }
    return nil
}

func walk(_ element: AXUIElement, depth: Int, maxDepth: Int) -> AxNode {
    let role = stringAttr(element, kAXRoleAttribute) ?? "AXUnknown"
    let subrole = stringAttr(element, kAXSubroleAttribute)
    let title = stringAttr(element, kAXTitleAttribute)
    let description = stringAttr(element, kAXDescriptionAttribute)
    let value = stringAttr(element, kAXValueAttribute)
    let help = stringAttr(element, kAXHelpAttribute)
    let enabled = boolAttr(element, kAXEnabledAttribute)
    let focused = boolAttr(element, kAXFocusedAttribute)
    let expanded = boolAttr(element, kAXExpandedAttribute)
    let modal = boolAttr(element, "AXModal")
    let selected = boolAttr(element, kAXSelectedAttribute)

    var children: [AxNode] = []
    if depth < maxDepth, let rawChildren = copyAttr(element, kAXChildrenAttribute) as? [AXUIElement] {
        children.reserveCapacity(rawChildren.count)
        for child in rawChildren {
            children.append(walk(child, depth: depth + 1, maxDepth: maxDepth))
        }
    }

    return AxNode(
        role: role,
        subrole: subrole,
        title: title,
        description: description,
        value: value,
        help: help,
        enabled: enabled,
        focused: focused,
        expanded: expanded,
        modal: modal,
        selected: selected,
        children: children
    )
}

if !AXIsProcessTrusted() {
    stderr(
        "ax-probe.swift: macOS Accessibility permission is not granted for this terminal.\n"
            + "Enable it in System Settings -> Privacy & Security -> Accessibility and retry."
    )
    exit(2)
}

let options = parseOptions(CommandLine.arguments)
let app = resolveApplication(options)
let appElement = AXUIElementCreateApplication(app.processIdentifier)

// Prefer the focused window; fall back to the first window or the application element itself.
let targetElement: AXUIElement
if let focusedWindow = copyAttr(appElement, kAXFocusedWindowAttribute) {
    targetElement = focusedWindow as! AXUIElement
} else if let windows = copyAttr(appElement, kAXWindowsAttribute) as? [AXUIElement], let first = windows.first {
    targetElement = first
} else {
    targetElement = appElement
}

let output = ProbeOutput(
    pid: app.processIdentifier,
    appName: app.localizedName ?? app.executableURL?.lastPathComponent ?? "Unknown",
    windowTitle: stringAttr(targetElement, kAXTitleAttribute),
    root: walk(targetElement, depth: 0, maxDepth: options.maxDepth)
)

let encoder = JSONEncoder()
encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
do {
    let data = try encoder.encode(output)
    FileHandle.standardOutput.write(data)
    FileHandle.standardOutput.write(Data("\n".utf8))
} catch {
    stderr("ax-probe.swift: failed to encode JSON: \(error)")
    exit(1)
}
