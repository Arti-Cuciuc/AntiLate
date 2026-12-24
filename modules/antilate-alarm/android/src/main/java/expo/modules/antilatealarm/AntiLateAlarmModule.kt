package expo.modules.antilatealarm

import android.app.KeyguardManager
import android.app.NotificationManager
import android.content.ComponentName
import android.content.pm.PackageManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.DocumentsContract
import android.provider.Settings
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class AntiLateAlarmModule : Module() {
  private val context: Context?
    get() = appContext.reactContext

  private fun getVibrator(): Vibrator? {
    val currentContext = context ?: return null

    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      currentContext
        .getSystemService(VibratorManager::class.java)
        ?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      currentContext.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }
  }

  override fun definition() = ModuleDefinition {
    Name("AntiLateAlarm")

    lateinit var documentCreator: AppContextActivityResultLauncher<String, Uri?>

    RegisterActivityContracts {
      documentCreator = registerForActivityResult(CreateDocumentContract())
    }

    // Resolves to false when the user closes the system dialog.
    AsyncFunction("saveTextFile") Coroutine { name: String, text: String ->
      val uri = documentCreator.launch(name) ?: return@Coroutine false
      val resolver = requireNotNull(context).contentResolver
      withContext(Dispatchers.IO) {
        try {
          requireNotNull(resolver.openOutputStream(uri, "wt")).use {
            it.write(text.toByteArray(Charsets.UTF_8))
          }
        } catch (error: Exception) {
          // Do not leave an empty file that looks like a good backup.
          runCatching { DocumentsContract.deleteDocument(resolver, uri) }
          throw error
        }
      }
      true
    }

    AsyncFunction("setLauncherDark") { dark: Boolean ->
      context?.let { updateLauncher(it, dark) }
      Unit
    }

    AsyncFunction("updateRouteWidget") { schedule: String ->
      context?.let { RouteWidget.save(it, schedule) }
      Unit
    }

    Function("hasVibrator") {
      getVibrator()?.hasVibrator() == true
    }

    Function("canUseFullScreenIntent") {
      val currentContext = context ?: return@Function false

      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        return@Function true
      }

      val notificationManager =
        currentContext.getSystemService(NotificationManager::class.java)

      notificationManager?.canUseFullScreenIntent() == true
    }

    AsyncFunction("openFullScreenIntentSettings") {
      val currentContext = context ?: return@AsyncFunction null

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        val intent = Intent(
          Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
          Uri.parse("package:${currentContext.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

        currentContext.startActivity(intent)
      }

      null
    }

    Function("canOpenOverApps") {
      context?.let { Settings.canDrawOverlays(it) } == true
    }

    AsyncFunction("openOverAppsSettings") {
      context?.startActivity(
        Intent(
          Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
          Uri.parse("package:${context?.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
      Unit
    }

    // Android turns a full-screen intent into a heads-up while the phone is in use.
    // "Display over other apps" lets us open the alarm ourselves in that case.
    Function("openAlarmScreen") {
      val currentContext = context ?: return@Function false
      if (appContext.currentActivity?.hasWindowFocus() == true) return@Function false
      if (!Settings.canDrawOverlays(currentContext)) return@Function false
      val intent = Intent()
        .setClassName(currentContext.packageName, "${currentContext.packageName}.MainActivity")
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      runCatching { currentContext.startActivity(intent) }.isSuccess
    }

    // showWhenLocked keeps the whole app above the lock screen, so an answered alarm
    // must also step back there: only the alarm itself may be visible without unlocking.
    Function("leaveAlarmScreen") { interrupted: Boolean ->
      val activity = appContext.currentActivity ?: return@Function false
      val locked = activity.getSystemService(KeyguardManager::class.java)?.isKeyguardLocked == true
      if (!interrupted && !locked) return@Function false
      activity.runOnUiThread { activity.moveTaskToBack(true) }
      true
    }

    Function("startAlarmVibration") {
      val vibrator = getVibrator() ?: return@Function false

      if (!vibrator.hasVibrator()) {
        return@Function false
      }

      val timings = longArrayOf(0, 850, 160, 850, 160, 1_150, 260)

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val amplitudes = intArrayOf(0, 255, 0, 255, 0, 255, 0)
        vibrator.vibrate(VibrationEffect.createWaveform(timings, amplitudes, 1))
      } else {
        @Suppress("DEPRECATION")
        vibrator.vibrate(timings, 1)
      }

      true
    }

    Function("stopAlarmVibration") {
      getVibrator()?.cancel()
    }
  }

  @Synchronized
  private fun updateLauncher(context: Context, dark: Boolean) {
    val pm = context.packageManager
    val pkg = context.packageName
    val darkIcon = ComponentName(pkg, "$pkg.LauncherDark")
    val lightIcon = ComponentName(pkg, "$pkg.LauncherLight")
    val enabled = PackageManager.COMPONENT_ENABLED_STATE_ENABLED
    val disabled = PackageManager.COMPONENT_ENABLED_STATE_DISABLED
    val flags = PackageManager.DONT_KILL_APP
    fun active(icon: ComponentName) = when (pm.getComponentEnabledSetting(icon)) {
      PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> icon == darkIcon
      else -> pm.getComponentEnabledSetting(icon) == enabled
    }
    val next = if (dark) darkIcon else lightIcon
    val previous = if (dark) lightIcon else darkIcon
    if (active(next) && !active(previous)) return
    if (Build.VERSION.SDK_INT >= 33) {
      pm.setComponentEnabledSettings(listOf(
        PackageManager.ComponentEnabledSetting(next, enabled, flags),
        PackageManager.ComponentEnabledSetting(previous, disabled, flags)
      ))
    } else {
      // Never leave the app without a launcher entry on older Android versions.
      pm.setComponentEnabledSetting(next, enabled, flags)
      pm.setComponentEnabledSetting(previous, disabled, flags)
    }
  }
}
