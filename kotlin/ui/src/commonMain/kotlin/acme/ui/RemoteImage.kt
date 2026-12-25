package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import coil3.compose.AsyncImage
import coil3.compose.AsyncImagePainter

/**
 * Loads a remote picture without exposing the image loader's types in component APIs or ejected
 * copies.
 */
@Composable
fun RemoteImage(
    src: String,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
    onLoaded: ((Boolean) -> Unit)? = null,
) {
    AsyncImage(
        model = src,
        contentDescription = contentDescription,
        modifier = modifier,
        contentScale = contentScale,
        onState = if (onLoaded != null) {
            { onLoaded(it is AsyncImagePainter.State.Success) }
        } else {
            null
        },
    )
}
