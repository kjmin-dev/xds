import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.androidMultiplatformLibrary)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
}

kotlin {
    iosArm64()
    iosSimulatorArm64()

    jvm()

    android {
        namespace = "com.example.acme.ui"
        compileSdk = libs.versions.android.compileSdk.get().toInt()
        minSdk = libs.versions.android.minSdk.get().toInt()

        compilerOptions {
            jvmTarget = JvmTarget.JVM_11
        }
        // The common tests also run against the Android build of the library, on this machine.
        withHostTest {}
    }

    sourceSets {
        commonMain.dependencies {
            // No Material library: the look comes from the tokens, so the components are drawn
            // on the same bare primitives as the React Native ones. The components take and the
            // tokens hold Compose's types (Modifier, Color, TextStyle, Easing), so whoever uses
            // them compiles against Compose too.
            api(libs.compose.runtime)
            api(libs.compose.foundation)
            api(libs.compose.ui)
            implementation(libs.haze.core)
            implementation(libs.haze.blur)
            // The one thing not drawn from the tokens: an avatar's picture, which has to be
            // fetched, decoded and cached. Coil does that on every platform.
            implementation(libs.coil.compose)
            implementation(libs.coil.network.ktor3)
            // A DatePicker's value is a day without a time or a zone.
            api(libs.kotlinx.datetime)
        }
        // Coil fetches through Ktor, which needs an HTTP engine on each platform.
        androidMain.dependencies {
            implementation(libs.ktor.client.android)
        }
        iosMain.dependencies {
            implementation(libs.ktor.client.darwin)
        }
        jvmMain.dependencies {
            implementation(libs.ktor.client.java)
        }
        commonTest.dependencies {
            implementation(libs.kotlin.test)
        }
        jvmTest.dependencies {
            // Skia's native library for this machine, which drawing off screen needs.
            implementation(compose.desktop.currentOs)
            // Compose UI test APIs (runComposeUiTest, SemanticsMatcher) for desktop accessibility checks.
            implementation(libs.compose.ui.test)
            // Sends Back to a sheet as the platform does. Compose UI brings the library itself, and
            // only leaves it out of what compiles against it.
            implementation(libs.navigationevent.compose)
            // Reads the component contract, design/components.json, which the tests hold the
            // components to.
            implementation(libs.kotlinx.serialization.json)
            // Reads Kotlin @Metadata on compiled composable facades for ApiContractTest.
            implementation("org.jetbrains.kotlin:kotlin-metadata-jvm:${libs.versions.kotlin.get()}")
        }
    }
}

// Draws the whole design preview off screen and writes it as PNG files, so the components can be
// looked at without starting an app. `-Pcaptures=<directory>` draws only the screens that the
// documentation shows, into that directory (an absolute path): `mise run docs:capture` asks for them.
tasks.register<JavaExec>("renderPreview") {
    group = "verification"
    description = "Writes PNG images of the design preview to build/preview"
    val test = kotlin.jvm().compilations["test"]
    classpath = files(test.output.allOutputs, test.runtimeDependencyFiles)
    mainClass = "acme.ui.RenderPreviewKt"
    val captures = providers.gradleProperty("captures")
    val project = layout.projectDirectory
    val output = captures.map { project.dir(it) }.orElse(rootProject.layout.buildDirectory.dir("preview"))
    outputs.dir(output)
    argumentProviders.add { listOf(output.get().asFile.path) + if (captures.isPresent) listOf("--captures") else emptyList() }
    systemProperty("java.awt.headless", "true")
}
