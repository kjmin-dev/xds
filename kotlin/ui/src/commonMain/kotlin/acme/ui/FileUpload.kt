package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import kotlin.math.roundToLong
import kotlinx.coroutines.launch

/** Where the upload of an [UploadFile] is. */
enum class UploadStatus { Uploading, Uploaded, Failed }

/**
 * Metadata for a file selected through [FileUpload].
 *
 * @param status Where its upload is, which the app says as it sends the file: a bar shows under
 *   the name while it goes on, a check once it is there, and [error] where it failed. Without one
 *   the file is only chosen.
 * @param progress How far its upload is, from 0 to 1. Without it the bar is one of unknown length.
 * @param error What went wrong with it, in place of the word for an error, while [status] is
 *   [UploadStatus.Failed].
 */
@Immutable
data class UploadFile(
    val name: String,
    val size: Long? = null,
    val type: String? = null,
    val uri: String? = null,
    val status: UploadStatus? = null,
    val progress: Float? = null,
    val error: String? = null,
)

/** Formats a byte count into a human-readable size such as `"0 B"`, `"1.5 KB"`, or `"2.4 MB"`. */
fun formatFileSize(bytes: Long): String {
    val safe = bytes.coerceAtLeast(0L)
    if (safe < 1024L) return "$safe B"
    val units = arrayOf("KB", "MB", "GB", "TB")
    var value = safe.toDouble() / 1024.0
    var unitIndex = 0
    while (value >= 1024.0 && unitIndex < units.lastIndex) {
        value /= 1024.0
        unitIndex++
    }
    val tenths = (value * 10.0).roundToLong()
    val whole = tenths / 10L
    val frac = tenths % 10L
    val number = if (frac == 0L || whole >= 100L) whole.toString() else "$whole.$frac"
    return "$number ${units[unitIndex]}"
}

/**
 * Lets a person choose one or more files, inspect their names and sizes, follow their upload, and
 * remove them.
 * Uses [onPick] when supplied, or the platform's file picker on desktop and iOS (and degrades
 * safely when no picker is available).
 *
 * @param label Always visible above the upload region and names it for assistive technology.
 * @param files Currently chosen files.
 * @param onFilesChange Called with the updated list when files are added or removed.
 * @param accept Comma-separated extensions (`.pdf`, `.png`) or MIME types (such as `application/pdf` or wildcard image types).
 * @param multiple Allows choosing more than one file.
 * @param maxFiles Maximum total number of files kept in [files].
 * @param maxFileSize Maximum size of a single picked file in bytes.
 * @param description Help shown under the control. Replaced by [error] while there is one.
 * @param error Validation or server error shown under the control.
 * @param browseLabel Overrides `browseFiles` from [Labels] on the picker button.
 * @param removeLabel Overrides `removeItem` from [Labels] on each file's remove button (`{name}` is replaced).
 * @param onPick Optional custom suspend picker overriding the platform picker.
 */
@Composable
fun FileUpload(
    label: String,
    files: List<UploadFile>,
    onFilesChange: (List<UploadFile>) -> Unit,
    modifier: Modifier = Modifier,
    accept: String? = null,
    multiple: Boolean = false,
    maxFiles: Int? = null,
    maxFileSize: Long? = null,
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
    browseLabel: String? = null,
    removeLabel: String? = null,
    onPick: (suspend () -> List<UploadFile>?)? = null,
) {
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val scope = rememberCoroutineScope()
    var isPicking by remember { mutableStateOf(false) }

    val latestFiles by rememberUpdatedState(files)
    val latestOnFilesChange by rememberUpdatedState(onFilesChange)
    val latestAccept by rememberUpdatedState(accept)
    val latestMultiple by rememberUpdatedState(multiple)
    val latestMaxFiles by rememberUpdatedState(maxFiles)
    val latestMaxFileSize by rememberUpdatedState(maxFileSize)
    val latestEnabled by rememberUpdatedState(enabled)

    val handlePicked: (List<UploadFile>) -> Unit = { picked ->
        if (latestEnabled && picked.isNotEmpty()) {
            val next = filterPickedFiles(
                existing = latestFiles,
                picked = picked,
                accept = latestAccept,
                multiple = latestMultiple,
                maxFiles = latestMaxFiles,
                maxFileSize = latestMaxFileSize,
            )
            if (next != latestFiles) {
                latestOnFilesChange(next)
            }
        }
    }

    val platformPicker = rememberPlatformFilePicker(
        accept = accept,
        multiple = multiple,
        onResult = handlePicked,
    )

    val triggerLabel = browseLabel ?: labels.browseFiles
    val removeTemplate = removeLabel ?: labels.removeItem
    val boxShape = RoundedCornerShape(Radius.md)
    val borderColor = when {
        error != null -> colors.fieldBorderInvalid
        else -> colors.fieldBorder
    }
    val boxFill = if (enabled) colors.fieldBackground else colors.backgroundDisabled

    Column(
        modifier = modifier
            .fillMaxWidth()
            .semantics {
                desktopAccessibleDescription(label, error = error)
                if (error != null) error(error)
            },
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        // The region carries the label for assistive technology so it is not read twice.
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(boxFill, boxShape)
                .border(
                    width = if (error != null) Border.widthThick else Border.widthThin,
                    color = borderColor,
                    shape = boxShape,
                )
                .padding(Space.s3),
            verticalArrangement = Arrangement.spacedBy(Space.s2),
            horizontalAlignment = Alignment.Start,
        ) {
            Button(
                label = triggerLabel,
                onClick = {
                    if (!latestEnabled || isPicking) return@Button
                    val picker = onPick
                    if (picker != null) {
                        isPicking = true
                        scope.launch {
                            try {
                                val picked = picker()
                                if (latestEnabled && picked != null) {
                                    handlePicked(picked)
                                }
                            } finally {
                                isPicking = false
                            }
                        }
                    } else {
                        platformPicker()
                    }
                },
                variant = ButtonVariant.Secondary,
                size = ControlSize.Md,
                enabled = enabled,
                iconStart = IconName.Upload,
            )
        }

        if (files.isNotEmpty()) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .semantics {
                        collectionInfo = CollectionInfo(rowCount = files.size, columnCount = 1)
                    },
                verticalArrangement = Arrangement.spacedBy(Space.s1_5),
            ) {
                files.forEachIndexed { index, file ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(colors.backgroundSurface, boxShape)
                            .border(Border.widthThin, colors.borderDefault, boxShape)
                            .padding(start = Space.s3, end = Space.s1_5, top = Space.s1_5, bottom = Space.s1_5)
                            .semantics {
                                collectionItemInfo = CollectionItemInfo(
                                    rowIndex = index,
                                    rowSpan = 1,
                                    columnIndex = 0,
                                    columnSpan = 1,
                                )
                            },
                        horizontalArrangement = Arrangement.spacedBy(Space.s2),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            name = IconName.FileText,
                            size = IconSize.Sm,
                            color = when {
                                !enabled -> colors.textDisabled
                                file.status == UploadStatus.Failed -> colors.statusDanger
                                else -> colors.textSecondary
                            },
                        )
                        Column(Modifier.weight(1f)) {
                            BasicText(
                                text = file.name,
                                style = Typography.body.resolved(if (enabled) colors.textPrimary else colors.textDisabled),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            val fileSize = file.size
                            if (fileSize != null || file.status == UploadStatus.Uploaded) {
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(Space.s2),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    if (fileSize != null) {
                                        BasicText(
                                            text = formatFileSize(fileSize),
                                            style = Typography.detail.resolved(if (enabled) colors.textSecondary else colors.textDisabled),
                                            maxLines = 1,
                                        )
                                    }
                                    if (file.status == UploadStatus.Uploaded) {
                                        Icon(
                                            name = IconName.Check,
                                            size = IconSize.Sm,
                                            color = colors.statusSuccess,
                                            label = labels.statusSuccess,
                                        )
                                    }
                                }
                            }
                            when (file.status) {
                                UploadStatus.Uploading -> ProgressBar(
                                    value = file.progress,
                                    label = file.name,
                                    modifier = Modifier.padding(vertical = Space.s1),
                                )
                                UploadStatus.Failed -> BasicText(
                                    text = file.error ?: labels.statusError,
                                    modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                                    style = Typography.detail.resolved(colors.statusDanger),
                                )
                                UploadStatus.Uploaded, null -> {}
                            }
                        }
                        IconButton(
                            icon = IconName.X,
                            label = formatNameLabel(removeTemplate, file.name),
                            onClick = {
                                onFilesChange(files.filterIndexed { i, _ -> i != index })
                            },
                            variant = ButtonVariant.Ghost,
                            size = ControlSize.Sm,
                            enabled = enabled,
                        )
                    }
                }
            }
        }

        when {
            error != null -> Text(
                text = error,
                modifier = Modifier.semantics { liveRegion = LiveRegionMode.Assertive },
                style = Typography.detail,
                tone = TextTone.Danger,
            )
            description != null -> Text(
                text = description,
                style = Typography.detail,
                tone = TextTone.Secondary,
            )
        }
    }
}

internal fun filterPickedFiles(
    existing: List<UploadFile>,
    picked: List<UploadFile>,
    accept: String?,
    multiple: Boolean,
    maxFiles: Int?,
    maxFileSize: Long?,
): List<UploadFile> {
    if (picked.isEmpty()) return existing
    val accepted = picked.filter { file ->
        val fileSize = file.size
        matchesAccept(file, accept) &&
            (maxFileSize == null || fileSize == null || fileSize <= maxFileSize)
    }
    if (accepted.isEmpty()) return existing
    if (!multiple) {
        if (maxFiles != null && maxFiles <= 0) return emptyList()
        return listOf(accepted.first())
    }
    val combined = existing + accepted
    if (maxFiles != null && combined.size > maxFiles) {
        return combined.take(maxFiles.coerceAtLeast(0))
    }
    return combined
}

internal fun matchesAccept(file: UploadFile, accept: String?): Boolean {
    if (accept.isNullOrBlank()) return true
    val tokens = accept.split(',').map { it.trim().lowercase() }.filter { it.isNotEmpty() }
    if (tokens.isEmpty()) return true
    val lowerName = file.name.lowercase()
    val mime = file.type?.substringBefore(';')?.trim()?.lowercase()?.takeIf { it.isNotEmpty() }
        ?: inferMimeType(lowerName)
    return tokens.any { token ->
        when {
            token == "*" || token == "*/*" -> true
            token.startsWith('.') -> lowerName.endsWith(token)
            token.endsWith("/*") -> mime != null && mime.startsWith(token.removeSuffix("*"))
            else -> mime == token
        }
    }
}

private fun inferMimeType(lowerName: String): String? {
    val dot = lowerName.lastIndexOf('.')
    if (dot < 0 || dot == lowerName.lastIndex) return null
    return when (lowerName.substring(dot + 1)) {
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        "gif" -> "image/gif"
        "webp" -> "image/webp"
        "svg" -> "image/svg+xml"
        "heic" -> "image/heic"
        "heif" -> "image/heif"
        "avif" -> "image/avif"
        "bmp" -> "image/bmp"
        "ico" -> "image/x-icon"
        "tif", "tiff" -> "image/tiff"
        "pdf" -> "application/pdf"
        "txt" -> "text/plain"
        "csv" -> "text/csv"
        "md" -> "text/markdown"
        "html", "htm" -> "text/html"
        "xml" -> "application/xml"
        "json" -> "application/json"
        "zip" -> "application/zip"
        "mp3" -> "audio/mpeg"
        "wav" -> "audio/wav"
        "ogg" -> "audio/ogg"
        "m4a" -> "audio/mp4"
        "mp4" -> "video/mp4"
        "mov" -> "video/quicktime"
        "webm" -> "video/webm"
        else -> null
    }
}
