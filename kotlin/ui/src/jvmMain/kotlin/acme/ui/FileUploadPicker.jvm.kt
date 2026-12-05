package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import java.awt.FileDialog
import java.awt.Frame
import java.awt.GraphicsEnvironment
import java.io.FilenameFilter
import java.nio.file.Files
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread
import kotlinx.coroutines.launch

// Guards against presenting overlapping native FileDialogs on rapid clicks.
private val isPickerOpen = AtomicBoolean(false)

@Composable
internal actual fun rememberPlatformFilePicker(
    accept: String?,
    multiple: Boolean,
    onResult: (List<UploadFile>) -> Unit,
): () -> Unit {
    val scope = rememberCoroutineScope()
    val latestAccept by rememberUpdatedState(accept)
    val latestMultiple by rememberUpdatedState(multiple)
    val latestOnResult by rememberUpdatedState(onResult)

    return remember {
        {
            if (!GraphicsEnvironment.isHeadless() && isPickerOpen.compareAndSet(false, true)) {
                val filterAccept = latestAccept
                val allowMultiple = latestMultiple
                // FileDialog blocks while open; run off the composition thread and return to Compose.
                try {
                    thread(name = "acme-file-picker", isDaemon = true) {
                        try {
                            val dialog = FileDialog(null as Frame?, null, FileDialog.LOAD)
                            try {
                                dialog.isMultipleMode = allowMultiple
                                if (!filterAccept.isNullOrBlank()) {
                                    dialog.filenameFilter = FilenameFilter { _, name ->
                                        matchesAccept(UploadFile(name = name), filterAccept)
                                    }
                                }
                                dialog.isVisible = true
                                val chosen = dialog.files.map { file ->
                                    UploadFile(
                                        name = file.name,
                                        size = file.length(),
                                        type = runCatching { Files.probeContentType(file.toPath()) }.getOrNull(),
                                        uri = file.toURI().toString(),
                                    )
                                }
                                if (chosen.isNotEmpty()) {
                                    scope.launch { latestOnResult(chosen) }
                                }
                            } finally {
                                dialog.dispose()
                            }
                        } finally {
                            isPickerOpen.set(false)
                        }
                    }
                } catch (e: Throwable) {
                    isPickerOpen.set(false)
                    throw e
                }
            }
        }
    }
}
