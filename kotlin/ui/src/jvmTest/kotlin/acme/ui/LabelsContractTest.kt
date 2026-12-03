package acme.ui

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
    fun anInnerProviderReplacesOnlyTheLabelsItNames() {
        val outer = ResolvedLabels.English.with(ComponentLabels(close = "닫기", back = "뒤로"))
        val inner = outer.with(ComponentLabels(back = "이전"))
        assertEquals(listOf("닫기", "이전", "Dismiss"), listOf(inner.close, inner.back, inner.dismiss))
    }
}
