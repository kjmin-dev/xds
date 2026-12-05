package acme.ui

import androidx.compose.runtime.Composable

/**
 * Returns a launcher that opens the platform's file picker when available and passes the chosen
 * files to [onResult]. Platforms without an embedded picker (or headless test environments)
 * return a safe no-op; apps can always supply [FileUpload]'s `onPick`.
 */
@Composable
internal expect fun rememberPlatformFilePicker(
    accept: String?,
    multiple: Boolean,
    onResult: (List<UploadFile>) -> Unit,
): () -> Unit
