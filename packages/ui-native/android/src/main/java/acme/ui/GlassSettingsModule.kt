package acme.ui

import android.app.ActivityManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.PowerManager
import android.view.accessibility.AccessibilityManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class GlassSettingsModule : Module() {
    private var stop: (() -> Unit)? = null

    private fun allowed(): Boolean {
        if (Build.VERSION.SDK_INT < 33) return false
        val owner = appContext.reactContext ?: return false
        val activity: ActivityManager? = owner.getSystemService(ActivityManager::class.java)
        val power: PowerManager? = owner.getSystemService(PowerManager::class.java)
        if (activity == null || power == null) return false
        val highContrast = if (Build.VERSION.SDK_INT >= 36) {
            val accessibility: AccessibilityManager? =
                owner.getSystemService(AccessibilityManager::class.java)
            accessibility?.isHighContrastTextEnabled ?: false
        } else {
            false
        }
        return !activity.isLowRamDevice && !power.isPowerSaveMode && !highContrast
    }

    override fun definition() = ModuleDefinition {
        Name("AcmeGlassSettings")
        Events("change")
        Function("allowed") { allowed() }
        OnStartObserving("change") {
            if (Build.VERSION.SDK_INT >= 33) {
                val owner = appContext.reactContext ?: return@OnStartObserving
                stop?.invoke()
                fun changed() = sendEvent("change", mapOf("allowed" to allowed()))
                val receiver = object : BroadcastReceiver() {
                    override fun onReceive(context: Context, intent: Intent) { changed() }
                }
                owner.registerReceiver(receiver, IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED), Context.RECEIVER_NOT_EXPORTED)
                val stopContrast: () -> Unit = if (Build.VERSION.SDK_INT >= 36) {
                    val accessibility: AccessibilityManager? =
                        owner.getSystemService(AccessibilityManager::class.java)
                    if (accessibility != null) {
                        val listener = AccessibilityManager.HighContrastTextStateChangeListener { changed() }
                        accessibility.addHighContrastTextStateChangeListener(owner.mainExecutor, listener)
                        val remove: () -> Unit = { accessibility.removeHighContrastTextStateChangeListener(listener) }
                        remove
                    } else {
                        {}
                    }
                } else ({})
                stop = {
                    try {
                        owner.unregisterReceiver(receiver)
                    } catch (_: IllegalArgumentException) {
                        // Already unregistered if the context was torn down.
                    }
                    stopContrast()
                }
            }
        }
        OnStopObserving("change") { stop?.invoke(); stop = null }
        OnDestroy { stop?.invoke(); stop = null }
    }
}
