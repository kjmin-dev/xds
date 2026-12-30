package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun FileUploadSection() {
    Section("File upload") {
        var attachments by remember {
            mutableStateOf(
                listOf(
                    UploadFile("brief.pdf", size = 245_760L, type = "application/pdf"),
                    UploadFile("wireframe.png", size = 1_480_000L, type = "image/png"),
                ),
            )
        }
        FileUpload(
            label = "Attachments",
            files = attachments,
            onFilesChange = { attachments = it },
            accept = ".pdf,image/*",
            multiple = true,
            maxFiles = 4,
            maxFileSize = 5L * 1024L * 1024L,
            description = "PDF or image files up to 5 MB.",
        )

        FileUpload(
            label = "Signed contract",
            files = emptyList(),
            onFilesChange = {},
            accept = ".pdf",
            error = "Upload a signed copy to continue.",
        )

        FileUpload(
            label = "Being sent",
            files = listOf(
                UploadFile("interview.mp4", size = 84_934_656L, status = UploadStatus.Uploading, progress = 0.6f),
                UploadFile("notes.pdf", size = 184_320L, status = UploadStatus.Uploaded),
                UploadFile("scan.tiff", size = 52_428_800L, status = UploadStatus.Failed, error = "The connection was lost."),
            ),
            onFilesChange = {},
            multiple = true,
        )

        FileUpload(
            label = "Archived export",
            files = listOf(UploadFile("q4-report.csv", size = 48_120L, type = "text/csv")),
            onFilesChange = {},
            enabled = false,
        )
    }
}
