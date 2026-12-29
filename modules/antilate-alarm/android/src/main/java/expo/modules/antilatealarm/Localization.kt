package expo.modules.antilatealarm

import android.content.Context
import android.content.res.Configuration
import org.json.JSONObject
import java.util.Locale

internal const val WIDGET_PREFERENCES = "route_widget"

/** Resources in the language chosen in the app. Without a choice they follow the phone. */
internal fun localized(context: Context): Context {
  val schedule = context.getSharedPreferences(WIDGET_PREFERENCES, Context.MODE_PRIVATE).getString("schedule", null)
  val language = schedule?.let { runCatching { JSONObject(it).optString("language") }.getOrNull() }
  if (language.isNullOrEmpty()) return context
  val configuration = Configuration(context.resources.configuration)
  configuration.setLocale(Locale.forLanguageTag(language))
  return context.createConfigurationContext(configuration)
}
