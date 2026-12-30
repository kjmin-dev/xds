package acme.ui

import acme.tokens.Colors
import acme.tokens.IconName
import acme.tokens.Space
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

private val SamplePeople = listOf(
    AvatarPerson("Kim Minjun", SamplePicture),
    AvatarPerson("Lee Seoyeon"),
    AvatarPerson("Park Jihoon", SamplePicture),
    AvatarPerson("Choi Yuna"),
    AvatarPerson("Jung Doyun"),
    AvatarPerson("Han Jiwoo"),
    AvatarPerson("Yoon Seojun"),
)

@Composable
internal fun CardSection(colors: Colors) {
    Section("Card") {
        Card(
            title = "Weekly report",
            description = "Updated a few minutes ago.",
            actions = { Badge("Online", tone = BadgeTone.Success, dot = true) },
        ) {
            Text("A card groups related content.", tone = TextTone.Secondary)
            Divider()
            Samples {
                Avatar("Kim Minjun", size = AvatarSize.Sm)
                Avatar("Kim Minjun")
                Avatar("Kim Minjun", size = AvatarSize.Lg)
                Avatar("Kim Minjun", size = AvatarSize.Xl)
                Avatar("다람쥐")
            }
            Samples {
                for (size in AvatarSize.entries) Avatar("Kim Minjun", size = size, src = SamplePicture)
                // The picture cannot be loaded, so the initials stay.
                Avatar("Lee Seoyeon", size = AvatarSize.Xl, src = BrokenPicture)
            }
            Samples(gap = Space.s6) {
                AvatarStack(SamplePeople.take(3))
                AvatarStack(SamplePeople)
                AvatarStack(SamplePeople, max = 2, size = AvatarSize.Sm, label = "7 members")
                AvatarStack(SamplePeople, max = 3, size = AvatarSize.Lg)
                AvatarStack(SamplePeople, max = 2, size = AvatarSize.Xl)
            }
            ProgressBar(0.6f, label = "Report progress")
            ProgressBar(label = "Search")
            Samples {
                Spinner(size = SpinnerSize.Sm)
                Spinner(label = "Loading")
            }
        }

        Card(
            title = "Hallasan at dawn",
            description = "24 photos from the trip.",
            media = {
                // Stands for a picture, which the preview does not download.
                Box(
                    modifier = Modifier.fillMaxWidth().height(144.dp).background(colors.accentSubtle).padding(Space.s3),
                    contentAlignment = Alignment.BottomEnd,
                ) {
                    Icon(IconName.Image, Modifier.align(Alignment.Center), size = IconSize.Xl, color = colors.accentDefault)
                    Badge("24", tone = BadgeTone.Overlay, icon = IconName.Image)
                }
            },
        ) {
            Text("Media runs from edge to edge, above the padding.", tone = TextTone.Secondary)
        }

        // Pressable cards as a choice of one: the whole card is the button.
        var plan by remember { mutableStateOf("team") }
        Card(
            title = "Personal",
            description = "For one person. Pressing the card chooses it.",
            onClick = { plan = "personal" },
            selected = plan == "personal",
        )
        Card(
            title = "Team",
            description = "For up to ten people.",
            onClick = { plan = "team" },
            selected = plan == "team",
        )
        Card(title = "Selected", description = "A card that is not pressable can be selected too.", selected = true)
    }
}
