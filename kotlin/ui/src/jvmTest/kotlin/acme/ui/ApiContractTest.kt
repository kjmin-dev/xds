package acme.ui

import java.io.File
import kotlin.metadata.Visibility
import kotlin.metadata.jvm.KotlinClassMetadata
import kotlin.metadata.visibility
import kotlin.test.Test
import kotlin.test.assertTrue
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

private const val ClientId = "kotlin-compose"
private const val ClientInput = "touch"

// Framework and Compose compiler plumbing parameters that are not component options.
private val Plumbing = setOf("modifier")

private fun appliesToCompose(difference: JsonObject): Boolean {
    val clients = difference["clients"] as? JsonArray
    if (clients != null) return clients.any { it.jsonPrimitive.content == ClientId }
    return difference["input"]?.jsonPrimitive?.content == ClientInput
}

private fun expectedOnCompose(component: JsonObject, option: String): Boolean {
    val differences = component["differences"] as? JsonArray ?: return true
    val restrictions = differences.map { it.jsonObject }.filter { diff ->
        diff["kind"]?.jsonPrimitive?.content == "only" &&
            diff["option"]?.jsonPrimitive?.content == option &&
            (diff["value"] == null || diff["value"] is JsonNull)
    }
    return restrictions.isEmpty() || restrictions.any(::appliesToCompose)
}

private fun composeName(component: JsonObject, canonical: String, entry: JsonObject): String {
    val override = entry["names"]?.jsonObject?.get(ClientId)?.jsonPrimitive?.content
    if (override != null) return override
    val props = component["api"]?.jsonObject?.get("props")?.jsonObject
    return when (canonical) {
        "disabled" -> "enabled"
        "children" -> "content"
        "onPress" -> "onClick"
        "onChange" -> when {
            props != null && "checked" in props -> "onCheckedChange"
            props != null && "expanded" in props -> "onExpandedChange"
            else -> "onValueChange"
        }
        else -> canonical
    }
}

private fun expectedOptions(component: JsonObject): Set<String> {
    val api = component["api"]?.jsonObject ?: return emptySet()
    val expected = sortedSetOf<String>()
    for (section in listOf("props", "events")) {
        val entries = api[section]?.jsonObject ?: continue
        for ((canonical, raw) in entries) {
            if (expectedOnCompose(component, canonical)) {
                expected.add(composeName(component, canonical, raw.jsonObject))
            }
        }
    }
    return expected
}

/**
 * Reads the compiled Kotlin `@Metadata` on the file facade for [source] and collects all
 * user-facing parameter names of every public `@Composable` overload named [symbol]. Reading
 * `@Metadata` handles inline value classes (`Color`, `Dp`) that Compose's synthetic `$composer`
 * parameters would otherwise confuse in `kotlin-reflect`.
 */
private fun actualComposeOptions(source: String, symbol: String): Set<String> {
    val fileName = File(source).nameWithoutExtension
    val pkg = ComponentDefaults::class.java.packageName
    val facade = Class.forName("$pkg.${fileName}Kt")
    val metadata = facade.getAnnotation(Metadata::class.java)
        ?: error("No @Metadata on $pkg.${fileName}Kt")
    val fileFacade = KotlinClassMetadata.readStrict(metadata) as? KotlinClassMetadata.FileFacade
        ?: error("$pkg.${fileName}Kt is not a Kotlin file facade")
    val params = sortedSetOf<String>()
    var found = false
    for (fn in fileFacade.kmPackage.functions) {
        if (fn.name != symbol || fn.visibility != Visibility.PUBLIC) continue
        found = true
        for (parameter in fn.valueParameters) {
            if (parameter.name.startsWith('$') || parameter.name in Plumbing) continue
            params.add(parameter.name)
        }
    }
    assertTrue(found, "No public composable function $symbol found in $pkg.${fileName}Kt")
    return params
}

class ApiContractTest {
    @Test
    fun everyComposeComponentApiMatchesTheContract() {
        val contract = Json.parseToJsonElement(File("../../design/components.json").readText()).jsonObject
        val problems = mutableListOf<String>()
        for (component in contract.getValue("components").jsonArray.map { it.jsonObject }) {
            val client = component.getValue("clients").jsonObject[ClientId]?.jsonObject ?: continue
            val name = component.getValue("name").jsonPrimitive.content
            val source = client.getValue("source").jsonPrimitive.content
            val symbol = client.getValue("symbol").jsonPrimitive.content

            val expected = expectedOptions(component)
            val actual = actualComposeOptions(source, symbol)
            val missing = expected - actual
            val extra = actual - expected
            if (missing.isNotEmpty() || extra.isNotEmpty()) {
                problems.add("$name ($symbol): missing=$missing, extra=$extra")
            }
        }
        assertTrue(
            problems.isEmpty(),
            "Compose component APIs differ from design/components.json:\n  ${problems.joinToString("\n  ")}",
        )
    }
}
