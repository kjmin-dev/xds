#!/usr/bin/env swift
// Dumps the live macOS NSAccessibility (AXUIElement) tree of a running desktop window as JSON,
// and optionally invokes `kAXPressAction` on a named control while capturing `AXObserver` events.
// Used by `tools/repo/src/ax-probe.ts` to inspect GPUI, Compose desktop, Electron, and Tauri
// accessibility bridges before and during screen-reader passes.

import AppKit
import ApplicationServices
import Foundation

struct ProbeOptions {
    var pid: pid_t?
    var appName: String?
    var maxDepth: Int = 16
    var waitMs: Int = 350
    var pressName: String?
    var observeMs: Int = 1000
}

struct AxNode: Encodable {
    let role: String
    let subrole: String?
    let roleDescription: String?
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

struct AxObservedEvent: Encodable {
    let notification: String
    let role: String
    let subrole: String?
    let name: String?
    let announcement: String?
    let priority: Int?
}

struct ProbeOutput: Encodable {
    let pid: Int32
    let appName: String
    let windowTitle: String?
    let root: AxNode
    let pressed: String?
    let events: [AxObservedEvent]?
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
        case "--wait-ms":
            index += 1
            if index < args.count, let parsed = Int(args[index]), parsed >= 0 {
                options.waitMs = parsed
            } else {
                stderr("ax-probe.swift: --wait-ms requires a non-negative integer")
                exit(1)
            }
        case "--press":
            index += 1
            if index < args.count {
                options.pressName = args[index]
            } else {
                stderr("ax-probe.swift: --press requires a control name")
                exit(1)
            }
        case "--observe-ms":
            index += 1
            if index < args.count, let parsed = Int(args[index]), parsed >= 0 {
                options.observeMs = parsed
            } else {
                stderr("ax-probe.swift: --observe-ms requires a non-negative integer")
                exit(1)
            }
        default:
            stderr("ax-probe.swift: unknown argument \(arg)")
            exit(1)
        }
        index += 1
    }
    if options.pid == nil && options.appName == nil {
        stderr("Usage: swift ax-probe.swift (--pid <pid> | --app <name>) [--max-depth <n>] [--wait-ms <n>] [--press <name>] [--observe-ms <n>]")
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
    let roleDescription = stringAttr(element, kAXRoleDescriptionAttribute)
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
        roleDescription: roleDescription,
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

func countNodes(_ node: AxNode) -> Int {
    var total = 1
    for child in node.children {
        total += countNodes(child)
    }
    return total
}

func resolveWindow(_ appElement: AXUIElement) -> AXUIElement {
    if let focusedWindow = copyAttr(appElement, kAXFocusedWindowAttribute) {
        return focusedWindow as! AXUIElement
    } else if let windows = copyAttr(appElement, kAXWindowsAttribute) as? [AXUIElement], let first = windows.first {
        return first
    }
    return appElement
}

func findControl(_ element: AXUIElement, matching targetName: String, depth: Int, maxDepth: Int) -> AXUIElement? {
    if depth > maxDepth { return nil }
    let role = stringAttr(element, kAXRoleAttribute) ?? ""
    if role == "AXButton" || role == "AXCheckBox" || role == "AXPopUpButton" {
        let title = stringAttr(element, kAXTitleAttribute, limit: 240)
        let desc = stringAttr(element, kAXDescriptionAttribute, limit: 240)
        if title == targetName || desc == targetName {
            return element
        }
    }
    if let rawChildren = copyAttr(element, kAXChildrenAttribute) as? [AXUIElement] {
        for child in rawChildren {
            if let hit = findControl(child, matching: targetName, depth: depth + 1, maxDepth: maxDepth) {
                return hit
            }
        }
    }
    return nil
}

final class EventRecorder {
    var events: [AxObservedEvent] = []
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

// Nudge lazy accessibility bridges (Chromium/Electron, WebKit, AccessKit) to populate their tree.
_ = AXUIElementSetAttributeValue(appElement, "AXManualAccessibility" as CFString, kCFBooleanTrue)
if options.pressName != nil {
    _ = AXUIElementSetAttributeValue(appElement, "AXEnhancedUserInterface" as CFString, kCFBooleanTrue)
}

var targetElement = resolveWindow(appElement)
_ = copyAttr(targetElement, kAXChildrenAttribute)

var root = walk(targetElement, depth: 0, maxDepth: options.maxDepth)
if countNodes(root) <= 8 && options.waitMs > 0 {
    // Lazy bridges such as accesskit_macos activate on the first query and publish the full tree
    // on the next frame; retry once after a short settle window.
    RunLoop.current.run(until: Date().addingTimeInterval(Double(options.waitMs) / 1000.0))
    targetElement = resolveWindow(appElement)
    root = walk(targetElement, depth: 0, maxDepth: options.maxDepth)
}

var pressedName: String? = nil
var observedEvents: [AxObservedEvent]? = nil

if let targetName = options.pressName {
    let recorder = EventRecorder()
    var observer: AXObserver?
    let callback: AXObserverCallbackWithInfo = { _, element, notification, userInfo, refcon in
        guard let refcon = refcon else { return }
        let box = Unmanaged<EventRecorder>.fromOpaque(refcon).takeUnretainedValue()
        let notif = notification as String
        let role = stringAttr(element, kAXRoleAttribute) ?? "AXUnknown"
        let subrole = stringAttr(element, kAXSubroleAttribute)
        let name = stringAttr(element, kAXTitleAttribute)
            ?? stringAttr(element, kAXDescriptionAttribute)
            ?? stringAttr(element, kAXValueAttribute)
        var announcement: String? = nil
        var priority: Int? = nil
        if let dict = userInfo as? [String: Any] {
            if let text = dict["AXAnnouncementKey"] as? String {
                announcement = text
            }
            if let num = dict["AXPriorityKey"] as? NSNumber {
                priority = num.intValue
            }
        }
        box.events.append(
            AxObservedEvent(
                notification: notif,
                role: role,
                subrole: subrole,
                name: name,
                announcement: announcement,
                priority: priority
            )
        )
    }

    if AXObserverCreateWithInfoCallback(app.processIdentifier, callback, &observer) == .success,
       let obs = observer {
        let refcon = Unmanaged.passUnretained(recorder).toOpaque()
        let notifications = [
            kAXFocusedUIElementChangedNotification,
            kAXValueChangedNotification,
            "AXLiveRegionChanged",
            "AXLiveRegionCreated",
            "AXAnnouncementRequested",
            kAXWindowCreatedNotification,
            kAXSheetCreatedNotification,
            kAXSelectedChildrenChangedNotification,
        ]
        for notif in notifications {
            AXObserverAddNotification(obs, appElement, notif as CFString, refcon)
        }
        CFRunLoopAddSource(CFRunLoopGetCurrent(), AXObserverGetRunLoopSource(obs), .defaultMode)
    }

    // Drain any initial activation burst before pressing the requested control.
    RunLoop.current.run(until: Date().addingTimeInterval(Double(max(options.waitMs, 250)) / 1000.0))
    recorder.events.removeAll()

    targetElement = resolveWindow(appElement)
    guard let control = findControl(targetElement, matching: targetName, depth: 0, maxDepth: options.maxDepth) else {
        stderr("ax-probe.swift: control '\(targetName)' not found")
        exit(1)
    }
    let status = AXUIElementPerformAction(control, kAXPressAction as CFString)
    if status != .success {
        stderr("ax-probe.swift: AXPress on '\(targetName)' failed with error \(status.rawValue)")
        exit(1)
    }
    pressedName = targetName
    RunLoop.current.run(until: Date().addingTimeInterval(Double(options.observeMs) / 1000.0))
    observedEvents = recorder.events

    targetElement = resolveWindow(appElement)
    root = walk(targetElement, depth: 0, maxDepth: options.maxDepth)
}

let output = ProbeOutput(
    pid: app.processIdentifier,
    appName: app.localizedName ?? app.executableURL?.lastPathComponent ?? "Unknown",
    windowTitle: stringAttr(targetElement, kAXTitleAttribute),
    root: root,
    pressed: pressedName,
    events: observedEvents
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
