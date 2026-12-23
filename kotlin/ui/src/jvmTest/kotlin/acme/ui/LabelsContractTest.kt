package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import acme.tokens.MotionPreference
import androidx.compose.foundation.layout.Column
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.LayoutDirection
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

class LabelsContractTest {
    @Test
    fun theBuiltInLabelsAreTheContractsWithItsDefaults() {
        // Gradle runs the tests in the module's directory, two below the one design/ is in.
        val contract = Json.parseToJsonElement(File("../../design/components.json").readText()).jsonObject
        val expected = contract.getValue("labels").jsonObject
            .filterValues { it is JsonObject }
            .mapValues { (_, label) -> label.jsonObject.getValue("default").jsonPrimitive.content }
            .toSortedMap()
        val english = ResolvedLabels.English
        val actual = ResolvedLabels::class.java.declaredFields
            .filterNot { java.lang.reflect.Modifier.isStatic(it.modifiers) }
            .associate { field -> field.isAccessible = true; field.name to field.get(english) as String }
            .toSortedMap()
        assertEquals(expected, actual)
        // Every label the app may give is one the components take.
        assertEquals(
            expected.keys,
            ComponentLabels::class.java.declaredFields
                .filterNot { java.lang.reflect.Modifier.isStatic(it.modifiers) }
                .map { it.name }
                .toSortedSet(),
        )
    }

    @Test
    fun theContractListsTheLabelsInAlphabeticalOrder() {
        val contract = Json.parseToJsonElement(File("../../design/components.json").readText()).jsonObject
        val keys = contract.getValue("labels").jsonObject.keys.filterNot { it.startsWith('$') }
        // Sorted, two changes that each add a label add it in different places, not both at the end.
        assertEquals(
            keys.sorted(),
            keys,
            "keep the keys of `labels` in design/components.json in alphabetical order",
        )
    }

    @Test
    fun anInnerProviderReplacesOnlyTheLabelsItNames() {
        val outer = ResolvedLabels.English.with(ComponentLabels(close = "닫기", back = "뒤로"))
        val inner = outer.with(ComponentLabels(back = "이전"))
        assertEquals(listOf("닫기", "이전", "Dismiss"), listOf(inner.close, inner.back, inner.dismiss))
    }

    @Test
    fun builtInLocalePresetsResolveBcp47TagsAndDirection() {
        assertEquals(acme.tokens.LabelLocale.Ko, acme.tokens.LabelLocale.fromTag("ko-KR"))
        assertEquals(acme.tokens.LabelLocale.ZhHans, acme.tokens.LabelLocale.fromTag("zh-CN"))
        assertEquals(acme.tokens.LabelLocale.En, acme.tokens.LabelLocale.fromTag("zh-TW"))
        assertEquals(acme.tokens.LabelLocale.Ar, acme.tokens.LabelLocale.fromTag("ar-SA"))
        assertEquals(acme.tokens.LocaleDirection.Rtl, acme.tokens.LabelLocale.Ar.direction)
        assertEquals(acme.tokens.LocaleDirection.Ltr, acme.tokens.LabelLocale.Ko.direction)
        assertEquals("닫기", ComponentLabels.forLocale("ko-KR").close)
        assertEquals("إغلاق", ComponentLabels.forLocale("ar-SA").close)
        assertEquals(
            ResolvedLabels.English.close,
            ResolvedLabels.fromPreset(acme.tokens.LabelLocale.En.preset).close,
        )
    }

    @OptIn(ExperimentalTestApi::class)
    @Test
    fun labelsApplyDirectionSetsRtlLayoutDirectionForArabic() = runComposeUiTest {
        var observedDir: LayoutDirection? = null
        var observedDismiss: String? = null
        setContent {
            Labels(locale = "ar-SA", applyDirection = true) {
                observedDir = LocalLayoutDirection.current
                observedDismiss = LocalLabels.current.dismiss
            }
        }
        waitForIdle()
        assertEquals(LayoutDirection.Rtl, observedDir)
        assertEquals("تجاهل", observedDismiss)
    }

    @OptIn(ExperimentalTestApi::class)
    @Test
    fun theFieldsAndTheTrendAreNamedInTheAppsLanguage() = runComposeUiTest {
        setContent {
            AcmeTheme(Mode.Light, Input.Touch, motion = MotionPreference.Reduced) {
                Labels(locale = "ko-KR") {
                    Column {
                        DateTimePicker("출시")
                        StatCard("방문", "120", sparkline = listOf(1f, 3f, 2f))
                    }
                }
            }
        }
        onNodeWithContentDescription("출시 날짜", substring = true).assertExists()
        onNodeWithContentDescription("출시 시간", substring = true).assertExists()
        onNodeWithText("선택…", useUnmergedTree = true).assertExists()
        onNodeWithContentDescription("방문 추이", substring = true, useUnmergedTree = true).assertExists()
    }
}
