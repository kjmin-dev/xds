package acme.ui

import acme.tokens.DefaultTheme
import acme.tokens.Density
import acme.tokens.Input
import acme.tokens.LocalTheme
import acme.tokens.MotionPreference
import acme.tokens.MotionTokens
import acme.tokens.Sizes
import acme.tokens.motion
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.unit.Density as ComposeDensity
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class DensityAndMotionTest {
    @Test
    fun compactDensityShrinksSizesAndNestedComfortableRestoresThem() {
        var outerDensity: Density? = null
        var outerSizes: Sizes? = null
        var innerDensity: Density? = null
        var innerSizes: Sizes? = null

        val scene = ImageComposeScene(width = 200, height = 200, density = ComposeDensity(1f)) {
            AcmeTheme(input = Input.Pointer, density = Density.Compact) {
                outerDensity = LocalDensity.current
                outerSizes = LocalSizes.current
                AcmeTheme(density = Density.Comfortable) {
                    innerDensity = LocalDensity.current
                    innerSizes = LocalSizes.current
                }
            }
        }
        scene.render().close()
        scene.close()

        assertEquals(Density.Compact, outerDensity)
        assertEquals(30.dp, outerSizes?.controlMd)
        assertEquals(DefaultTheme.pointerCompact, outerSizes)

        assertEquals(Density.Comfortable, innerDensity)
        assertEquals(36.dp, innerSizes?.controlMd)
        assertEquals(DefaultTheme.pointer, innerSizes)
    }

    @Test
    fun motionPreferenceOverridesReducedMotionAndMotionTokens() {
        var reducedPref: MotionPreference? = null
        var reducedFlag: Boolean? = null
        var reducedMotion: MotionTokens? = null
        var standardPref: MotionPreference? = null
        var standardFlag: Boolean? = null
        var standardMotion: MotionTokens? = null

        val scene = ImageComposeScene(width = 200, height = 200, density = ComposeDensity(1f)) {
            AcmeTheme(motion = MotionPreference.Reduced) {
                reducedPref = LocalMotion.current
                reducedFlag = LocalReducedMotion.current
                reducedMotion = LocalTheme.current.motion(LocalReducedMotion.current)
                AcmeTheme(motion = MotionPreference.Standard) {
                    standardPref = LocalMotion.current
                    standardFlag = LocalReducedMotion.current
                    standardMotion = LocalTheme.current.motion(LocalReducedMotion.current)
                }
            }
        }
        scene.render().close()
        scene.close()

        assertEquals(MotionPreference.Reduced, reducedPref)
        assertTrue(reducedFlag == true)
        assertEquals(0, reducedMotion?.durationFast)
        assertEquals(0, reducedMotion?.durationNormal)
        assertEquals(1f, reducedMotion?.pressScale)
        assertEquals(DefaultTheme.motion.durationToast, reducedMotion?.durationToast)

        assertEquals(MotionPreference.Standard, standardPref)
        assertFalse(standardFlag == true)
        assertEquals(DefaultTheme.motion.durationFast, standardMotion?.durationFast)
    }
}
