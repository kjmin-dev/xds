import SwiftUI
import UniformTypeIdentifiers

/// Portable representation of a chosen file across clients.
public struct UploadFile: Sendable, Equatable, Identifiable {
    public let id: String
    public let name: String
    public let size: Int?
    public let type: String?
    public let uri: String?

    public init(
        id: String = UUID().uuidString,
        name: String,
        size: Int? = nil,
        type: String? = nil,
        uri: String? = nil
    ) {
        self.id = id
        self.name = name
        self.size = size
        self.type = type
        self.uri = uri
    }
}

/// Formats a byte count into a short, readable size label (e.g. `240 KB`, `1.5 MB`).
public func formatFileSize(_ bytes: Int) -> String {
    guard bytes > 0 else { return "0 B" }
    let units = ["B", "KB", "MB", "GB"]
    var value = Double(bytes)
    var unit = 0
    while value >= 1024 && unit < units.count - 1 {
        value /= 1024
        unit += 1
    }
    if unit == 0 {
        return "\(bytes) B"
    }
    if value >= 10 {
        return "\(Int(value.rounded())) \(units[unit])"
    }
    let rounded = (value * 10).rounded() / 10
    if rounded.rounded() == rounded {
        return "\(Int(rounded)) \(units[unit])"
    }
    return String(format: "%.1f %@", rounded, units[unit])
}

/// File picker trigger with chosen file list and native `.fileImporter` integration.
public struct AcmeFileUpload: View {
    private let label: String
    @Binding private var files: [UploadFile]
    private let accept: String?
    private let multiple: Bool
    private let maxFiles: Int?
    private let maxFileSize: Int?
    private let description: String?
    private let error: String?
    private let disabled: Bool
    private let browseLabel: String?
    private let removeLabel: String?
    private let onPick: (@MainActor () async -> [UploadFile]?)?

    @State private var isImporting = false
    @State private var isPicking = false
    @State private var latestInactive = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.isEnabled) private var isEnabled

    public init(
        label: String,
        files: Binding<[UploadFile]>,
        accept: String? = nil,
        multiple: Bool = false,
        maxFiles: Int? = nil,
        maxFileSize: Int? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false,
        browseLabel: String? = nil,
        removeLabel: String? = nil,
        onPick: (@MainActor () async -> [UploadFile]?)? = nil
    ) {
        self.label = label
        self._files = files
        self.accept = accept
        self.multiple = multiple
        self.maxFiles = maxFiles
        self.maxFileSize = maxFileSize
        self.description = description
        self.error = error
        self.disabled = disabled
        self.browseLabel = browseLabel
        self.removeLabel = removeLabel
        self.onPick = onPick
    }

    nonisolated static func parseAccept(_ accept: String?) -> [String] {
        guard let accept else { return [] }
        return accept
            .split(separator: ",")
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
    }

    nonisolated static func matchesAccept(_ file: UploadFile, accept: String?) -> Bool {
        let tokens = parseAccept(accept)
        guard !tokens.isEmpty else { return true }
        let lowerName = file.name.lowercased()
        let explicitType = file.type?.trimmingCharacters(in: .whitespacesAndNewlines)
        let inferredUTType: UTType? = {
            guard explicitType == nil || explicitType?.isEmpty == true else { return nil }
            let ext = URL(fileURLWithPath: file.name).pathExtension
            guard !ext.isEmpty else { return nil }
            return UTType(filenameExtension: ext)
        }()
        let lowerMime = (explicitType?.isEmpty == false ? explicitType : inferredUTType?.preferredMIMEType)?
            .lowercased() ?? ""
        return tokens.contains { raw in
            let token = raw.lowercased()
            if token == "*/*" { return true }
            if token.hasPrefix(".") { return lowerName.hasSuffix(token) }
            if token.hasSuffix("/*") {
                if lowerMime.hasPrefix(String(token.dropLast())) { return true }
                if lowerMime.isEmpty, let ut = inferredUTType {
                    switch token {
                    case "image/*": return ut.conforms(to: .image)
                    case "audio/*": return ut.conforms(to: .audio)
                    case "video/*": return ut.conforms(to: .movie) || ut.conforms(to: .video)
                    case "text/*": return ut.conforms(to: .text)
                    default: return false
                    }
                }
                return false
            }
            return lowerMime == token
        }
    }

    nonisolated static func mergeFiles(
        current: [UploadFile],
        incoming: [UploadFile],
        multiple: Bool,
        maxFiles: Int?,
        maxFileSize: Int?,
        accept: String?
    ) -> [UploadFile] {
        let valid = incoming.filter { file in
            if !matchesAccept(file, accept: accept) { return false }
            if let maxFileSize, let size = file.size, size > maxFileSize {
                return false
            }
            return true
        }
        guard !valid.isEmpty else { return current }
        if !multiple {
            return [valid[0]]
        }
        let limit = maxFiles.map { max(1, $0) }
        var merged = current
        for file in valid {
            if let limit, merged.count >= limit { break }
            let duplicate = merged.contains { existing in
                existing.name == file.name && existing.size == file.size
            }
            if !duplicate {
                merged.append(file)
            }
        }
        return merged
    }

    nonisolated static func allowedContentTypes(for accept: String?) -> [UTType] {
        let tokens = parseAccept(accept)
        guard !tokens.isEmpty else { return [.item] }
        var types: [UTType] = []
        var seen = Set<UTType>()
        func append(_ type: UTType) {
            if seen.insert(type).inserted {
                types.append(type)
            }
        }
        for raw in tokens {
            let token = raw.lowercased()
            if token == "*/*" {
                append(.item)
            } else if token.hasPrefix(".") {
                let ext = String(token.dropFirst())
                if let ut = UTType(filenameExtension: ext) {
                    append(ut)
                }
            } else if token == "image/*" {
                append(.image)
            } else if token == "audio/*" {
                append(.audio)
            } else if token == "video/*" {
                append(.movie)
                append(.video)
            } else if token == "text/*" {
                append(.text)
            } else if token.hasSuffix("/*") {
                append(.item)
            } else if let ut = UTType(mimeType: token) {
                append(ut)
            }
        }
        return types.isEmpty ? [.item] : types
    }

    private static func uploadFile(from url: URL) -> UploadFile {
        let accessed = url.startAccessingSecurityScopedResource()
        defer { if accessed { url.stopAccessingSecurityScopedResource() } }
        let values = try? url.resourceValues(forKeys: [.fileSizeKey, .contentTypeKey, .nameKey])
        let name = values?.name ?? url.lastPathComponent
        let size = values?.fileSize
        let mime = values?.contentType?.preferredMIMEType
            ?? UTType(filenameExtension: url.pathExtension)?.preferredMIMEType
        return UploadFile(
            id: url.absoluteString,
            name: name,
            size: size,
            type: mime,
            uri: url.absoluteString
        )
    }

    private func formattedRemoveLabel(for name: String) -> String {
        if let removeLabel {
            return removeLabel.replacingOccurrences(of: "{name}", with: name)
        }
        return labels.formatRemoveItem(name)
    }

    public var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let invalid = error != nil
        let rowShape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        VStack(alignment: .leading, spacing: theme.space.s2) {
            AcmeText.styled(
                label,
                variant: .label,
                tone: .inherit,
                color: inactive ? c.textDisabled : c.textPrimary
            )

            AcmeButton(
                browseLabel ?? labels.browseFiles,
                variant: .secondary,
                size: .md,
                disabled: inactive,
                iconStart: .upload
            ) {
                guard !inactive, !isPicking else { return }
                if let onPick {
                    isPicking = true
                    Task { @MainActor in
                        defer { isPicking = false }
                        guard let picked = await onPick() else { return }
                        // Read `@State` mirror rather than the pre-await struct snapshot so disabling while the picker is open cancels the write.
                        guard !latestInactive, !disabled, isEnabled else { return }
                        let next = Self.mergeFiles(
                            current: files,
                            incoming: picked,
                            multiple: multiple,
                            maxFiles: maxFiles,
                            maxFileSize: maxFileSize,
                            accept: accept
                        )
                        if next != files {
                            files = next
                        }
                    }
                } else {
                    isImporting = true
                }
            }
            .accessibilityHint(error ?? description ?? "")

            if !files.isEmpty {
                VStack(spacing: theme.space.s1_5) {
                    ForEach(files) { file in
                        HStack(spacing: theme.space.s2) {
                            AcmeIcon(
                                .fileText,
                                size: .sm,
                                color: inactive ? c.textDisabled : c.textSecondary
                            )

                            VStack(alignment: .leading, spacing: theme.space.s0_5) {
                                AcmeText.styled(
                                    file.name,
                                    variant: .label,
                                    tone: .inherit,
                                    color: inactive ? c.textDisabled : c.fieldText,
                                    lineLimit: 1
                                )
                                if let size = file.size {
                                    AcmeText.styled(
                                        formatFileSize(size),
                                        variant: .footnote,
                                        tone: .inherit,
                                        color: inactive ? c.textDisabled : c.textSecondary,
                                        lineLimit: 1
                                    )
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)

                            AcmeIconButton(
                                icon: .x,
                                label: formattedRemoveLabel(for: file.name),
                                variant: .ghost,
                                size: .sm,
                                disabled: inactive
                            ) {
                                if let index = files.firstIndex(where: { $0.id == file.id }) {
                                    files.remove(at: index)
                                }
                            }
                        }
                        .padding(.leading, theme.space.s3)
                        .padding(.trailing, theme.space.s1)
                        .padding(.vertical, theme.space.s1_5)
                        .background(rowShape.fill(inactive ? c.backgroundDisabled : c.fieldBackground))
                        .overlay(
                            rowShape.strokeBorder(
                                invalid ? c.fieldBorderInvalid : c.borderDefault,
                                lineWidth: invalid ? theme.border.widthThick : theme.border.widthThin
                            )
                        )
                    }
                }
            }

            if let error {
                AcmeText(error, variant: .footnote, tone: .danger)
            } else if let description {
                AcmeText(description, variant: .footnote, tone: .secondary)
            }
        }
        .onChange(of: inactive, initial: true) { _, next in
            latestInactive = next
        }
        .fileImporter(
            isPresented: $isImporting,
            allowedContentTypes: Self.allowedContentTypes(for: accept),
            allowsMultipleSelection: multiple
        ) { result in
            guard !inactive, case .success(let urls) = result else { return }
            let incoming = urls.map(Self.uploadFile(from:))
            let next = Self.mergeFiles(
                current: files,
                incoming: incoming,
                multiple: multiple,
                maxFiles: maxFiles,
                maxFileSize: maxFileSize,
                accept: accept
            )
            if next != files {
                files = next
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
}
