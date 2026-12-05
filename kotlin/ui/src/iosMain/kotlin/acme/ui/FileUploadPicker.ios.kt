package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import kotlinx.cinterop.ExperimentalForeignApi
import platform.Foundation.NSFileManager
import platform.Foundation.NSFileSize
import platform.Foundation.NSNumber
import platform.Foundation.NSURL
import platform.UIKit.UIApplication
import platform.UIKit.UIDocumentPickerDelegateProtocol
import platform.UIKit.UIDocumentPickerViewController
import platform.UIKit.UIViewController
import platform.UIKit.UIWindow
import platform.UIKit.UIWindowScene
import platform.UniformTypeIdentifiers.UTType
import platform.UniformTypeIdentifiers.UTTypeItem
import platform.darwin.NSObject

// Retains the active picker delegate until UIKit calls back; UIDocumentPickerViewController holds
// its delegate weakly.
private var activePickerDelegate: DocumentPickerDelegate? = null

@OptIn(ExperimentalForeignApi::class)
@Composable
internal actual fun rememberPlatformFilePicker(
    accept: String?,
    multiple: Boolean,
    onResult: (List<UploadFile>) -> Unit,
): () -> Unit {
    val latestAccept by rememberUpdatedState(accept)
    val latestMultiple by rememberUpdatedState(multiple)
    val latestOnResult by rememberUpdatedState(onResult)

    return remember {
        {
            if (activePickerDelegate == null) {
                val presenter = topViewController()
                if (presenter != null) {
                    val contentTypes = resolveContentTypes(latestAccept)
                    val picker = UIDocumentPickerViewController(forOpeningContentTypes = contentTypes)
                    picker.allowsMultipleSelection = latestMultiple
                    val delegate = DocumentPickerDelegate(
                        onPicked = { picked ->
                            activePickerDelegate = null
                            if (picked.isNotEmpty()) latestOnResult(picked)
                        },
                        onCancelled = {
                            activePickerDelegate = null
                        },
                    )
                    activePickerDelegate = delegate
                    picker.delegate = delegate
                    presenter.presentViewController(picker, animated = true, completion = null)
                }
            }
        }
    }
}

@OptIn(ExperimentalForeignApi::class)
private class DocumentPickerDelegate(
    private val onPicked: (List<UploadFile>) -> Unit,
    private val onCancelled: () -> Unit,
) : NSObject(), UIDocumentPickerDelegateProtocol {
    override fun documentPicker(
        controller: UIDocumentPickerViewController,
        didPickDocumentsAtURLs: List<*>,
    ) {
        val manager = NSFileManager.defaultManager
        val picked = didPickDocumentsAtURLs.mapNotNull { entry ->
            val url = entry as? NSURL ?: return@mapNotNull null
            val accessed = url.startAccessingSecurityScopedResource()
            try {
                val name = url.lastPathComponent ?: return@mapNotNull null
                val path = url.path
                val size = path?.let {
                    val attrs = manager.attributesOfItemAtPath(it, error = null)
                    (attrs?.get(NSFileSize) as? NSNumber)?.longLongValue
                }
                val mime = url.pathExtension?.let { ext ->
                    UTType.typeWithFilenameExtension(ext)?.preferredMIMEType
                }
                UploadFile(
                    name = name,
                    size = size,
                    type = mime,
                    uri = url.absoluteString,
                )
            } finally {
                if (accessed) url.stopAccessingSecurityScopedResource()
            }
        }
        onPicked(picked)
    }

    override fun documentPickerWasCancelled(controller: UIDocumentPickerViewController) {
        onCancelled()
    }
}

private fun resolveContentTypes(accept: String?): List<UTType> {
    if (accept.isNullOrBlank()) return listOf(UTTypeItem)
    val resolved = accept.split(',').mapNotNull { raw ->
        val token = raw.trim().lowercase()
        when {
            token.isEmpty() || token == "*" || token == "*/*" -> UTTypeItem
            token.startsWith('.') -> UTType.typeWithFilenameExtension(token.removePrefix("."))
            token.endsWith("/*") -> when (token.removeSuffix("/*")) {
                "image" -> UTType.typeWithIdentifier("public.image")
                "audio" -> UTType.typeWithIdentifier("public.audio")
                "video" -> UTType.typeWithIdentifier("public.movie")
                "text" -> UTType.typeWithIdentifier("public.text")
                else -> UTTypeItem
            }
            else -> UTType.typeWithMIMEType(token)
        }
    }
    return resolved.ifEmpty { listOf(UTTypeItem) }
}

private fun topViewController(): UIViewController? {
    val scenes = UIApplication.sharedApplication.connectedScenes
    val window = scenes
        .mapNotNull { it as? UIWindowScene }
        .flatMap { it.windows.mapNotNull { w -> w as? UIWindow } }
        .firstOrNull { it.isKeyWindow() }
        ?: return null
    var controller = window.rootViewController
    while (controller?.presentedViewController != null) {
        controller = controller.presentedViewController
    }
    return controller
}
