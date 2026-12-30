import AcmeUI
import SwiftUI

public struct FileUploadSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var files: [UploadFile] = [
        UploadFile(
            id: "spec",
            name: "tokens-spec.pdf",
            size: 245_760,
            type: "application/pdf"
        ),
        UploadFile(
            id: "hero",
            name: "hero-banner.png",
            size: 1_572_864,
            type: "image/png"
        ),
    ]
    @State private var invalidFiles: [UploadFile] = [
        UploadFile(
            id: "oversize",
            name: "archive.zip",
            size: 12_582_912,
            type: "application/zip"
        ),
    ]

    public init() {}

    public var body: some View {
        PreviewSection("FileUpload", description: "Native file picker trigger and removable file list.") {
            VStack(alignment: .leading, spacing: theme.space.s4) {
                AcmeFileUpload(
                    label: "Attachments",
                    files: $files,
                    accept: ".pdf,image/*",
                    multiple: true,
                    maxFiles: 5,
                    maxFileSize: 5 * 1024 * 1024,
                    description: "PDF or image files up to 5 MB."
                )

                AcmeFileUpload(
                    label: "Release package",
                    files: $invalidFiles,
                    error: "File exceeds the 5 MB limit."
                )

                AcmeFileUpload(
                    label: "Being sent",
                    files: .constant([
                        UploadFile(
                            id: "interview", name: "interview.mp4", size: 84_934_656,
                            status: .uploading, progress: 0.6),
                        UploadFile(id: "notes", name: "notes.pdf", size: 184_320, status: .uploaded),
                        UploadFile(
                            id: "scan", name: "scan.tiff", size: 52_428_800,
                            status: .failed, error: "The connection was lost."),
                    ]),
                    multiple: true
                )

                AcmeFileUpload(
                    label: "Locked archive",
                    files: .constant([
                        UploadFile(id: "locked", name: "readonly.pdf", size: 42_000, type: "application/pdf"),
                    ]),
                    disabled: true
                )
            }
        }
    }
}
