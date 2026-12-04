package acme.ui

import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics

@Composable
internal fun SkeletonSection() {
    Section("Skeleton") {
        // The card says that it is loading; the shapes are hidden from a screen reader.
        Card(modifier = Modifier.semantics(mergeDescendants = true) { contentDescription = "Loading" }) {
            Column(verticalArrangement = Arrangement.spacedBy(Space.s3)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(Space.s3),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Skeleton(shape = SkeletonShape.Circle, height = LocalSizes.current.avatarLg)
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Space.s2)) {
                        Skeleton(Modifier.fillMaxWidth(0.6f))
                        Skeleton(Modifier.fillMaxWidth(0.4f))
                    }
                }
                Skeleton(shape = SkeletonShape.Rect, height = Space.s16 * 2)
                Skeleton()
                Skeleton()
                Skeleton(Modifier.fillMaxWidth(0.7f))
            }
        }
    }
}
