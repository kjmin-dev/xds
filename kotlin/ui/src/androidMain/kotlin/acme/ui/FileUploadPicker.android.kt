package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember

// kotlin/ui has no androidx.activity dependency for ActivityResultContracts; Android apps supply
// FileUpload's `onPick` handler to bridge their ActivityResultLauncher.
@Composable
internal actual fun rememberPlatformFilePicker(
    accept: String?,
    multiple: Boolean,
    onResult: (List<UploadFile>) -> Unit,
): () -> Unit = remember { {} }
