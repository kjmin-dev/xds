package acme.ui

import androidx.compose.runtime.Composable

@Composable
internal fun CarouselSection() {
    Section("Carousel") {
        Carousel(
            "Reports",
            listOf(
                CarouselItem("design", "Design") { Text("Design review") },
                CarouselItem("release", "Release") { Text("Release notes") },
            ),
            loop = true,
        )
    }
}
