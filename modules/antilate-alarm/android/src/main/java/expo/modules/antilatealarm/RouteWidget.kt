package expo.modules.antilatealarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

private const val REFRESH = "expo.modules.antilatealarm.ROUTE_REFRESH"
private const val MINUTE = 60000L

private data class Route(val place: String, val prep: Long, val exit: Long, val arrival: Long)

private fun scheduleEntry(source: JSONObject, day: String, change: JSONObject? = null): Route? {
  val time = change?.optString("arrivalTime") ?: source.getString("arrivalTime")
  val arrival = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).parse("$day $time")?.time ?: return null
  val travel = change?.optInt("travelMinutes", source.getInt("travelMinutes")) ?: source.getInt("travelMinutes")
  val prep = change?.optInt("preparationMinutes", source.getInt("preparationMinutes")) ?: source.getInt("preparationMinutes")
  val exit = arrival - travel * MINUTE
  return Route(source.getString("place"), exit - prep * MINUTE, exit, arrival)
}

// Resolve each weekly series locally so it keeps working without an open JS session.
private fun nextRoute(data: JSONObject, now: Long): Route? {
  val dates = SimpleDateFormat("yyyy-MM-dd", Locale.US)
  val today = dates.format(now)
  val candidates = mutableListOf<Route>()
  val events = data.getJSONArray("events")
  for (i in 0 until events.length()) {
    val event = events.getJSONObject(i)
    scheduleEntry(event, event.getString("eventDate"))?.takeIf { it.arrival > now }?.let { candidates.add(it) }
  }
  val templates = data.getJSONArray("templates")
  for (i in 0 until templates.length()) {
    val template = templates.getJSONObject(i)
    val days = template.getJSONArray("weekdays")
    val weekdays = (0 until days.length()).map { days.getInt(it) }
    val skipped = template.optJSONObject("skippedDates") ?: JSONObject()
    val moves = template.optJSONObject("calendarMoves") ?: JSONObject()
    val calendar = Calendar.getInstance()
    fun scheduled() = (calendar.get(Calendar.DAY_OF_WEEK) + 5) % 7 + 1 in weekdays
    var first: Route? = null
    for (original in moves.keys()) {
      val move = moves.getJSONObject(original)
      val day = move.getString("eventDate")
      if (day < today || skipped.optBoolean(original)) continue
      calendar.time = dates.parse(original) ?: continue
      if (!scheduled()) continue
      val route = scheduleEntry(template, day, move) ?: continue
      if (route.arrival > now && route.arrival < (first?.arrival ?: Long.MAX_VALUE)) first = route
    }
    calendar.timeInMillis = now
    for (offset in 0..7 * (1 + skipped.length() + moves.length())) {
      val day = dates.format(calendar.time)
      if (scheduled() && !skipped.optBoolean(day) && !moves.has(day)) {
        val route = scheduleEntry(template, day)
        if (route != null && route.arrival > now) {
          if (route.arrival < (first?.arrival ?: Long.MAX_VALUE)) first = route
          break
        }
      }
      calendar.add(Calendar.DATE, 1)
    }
    first?.let { candidates.add(it) }
  }
  return candidates.minByOrNull { it.exit }
}

class RouteWidget : AppWidgetProvider() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      REFRESH, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED, Intent.ACTION_DATE_CHANGED -> refresh(context)
      else -> super.onReceive(context, intent)
    }
  }

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) =
    refresh(context, rotateQuote = true)

  override fun onDisabled(context: Context) {
    context.getSystemService(AlarmManager::class.java)?.cancel(tick(context))
  }

  companion object {
    private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    private fun storage(context: Context) = context.getSharedPreferences("route_widget", Context.MODE_PRIVATE)
    private fun tick(context: Context) = PendingIntent.getBroadcast(
      context, 0, Intent(context, RouteWidget::class.java).setAction(REFRESH), FLAGS
    )

    @Synchronized
    fun save(context: Context, schedule: String) {
      storage(context).edit().putString("schedule", schedule).apply()
      refresh(context)
    }

    @Synchronized
    private fun refresh(context: Context, rotateQuote: Boolean = false) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, RouteWidget::class.java))
      if (ids.isEmpty()) return
      val now = System.currentTimeMillis()
      val raw = storage(context).getString("schedule", null)
      val route = raw?.let { runCatching { nextRoute(JSONObject(it), now) }.getOrNull() }
      val views = RemoteViews(context.packageName, R.layout.antilate_route)
      val launch = Intent.makeMainActivity(ComponentName(context.packageName, context.packageName + ".MainActivity"))
      views.setOnClickPendingIntent(R.id.route_root, PendingIntent.getActivity(context, 41, launch, FLAGS))
      val alarms = context.getSystemService(AlarmManager::class.java) ?: return
      val alarm = tick(context)
      if (route == null) {
        alarms.cancel(alarm)
        val prefs = storage(context)
        val quotes = context.resources.getStringArray(R.array.route_quotes)
        val previous = prefs.getInt("quote", -1)
        val index = if (rotateQuote || previous !in quotes.indices || !prefs.getBoolean("empty", false)) {
          (previous + 1) % quotes.size
        } else previous
        prefs.edit().putInt("quote", index).putBoolean("empty", true).apply()
        views.setTextViewText(R.id.route_place, if (raw == null) "Откройте AntiLate" else "Нет запланированных встреч")
        views.setTextViewText(R.id.route_quote, quotes[index])
        views.setViewVisibility(R.id.route_quote, View.VISIBLE)
        views.setTextViewText(R.id.route_label, "")
        views.setChronometer(R.id.route_timer, 0L, null, false)
        for (id in listOf(R.id.route_steps, R.id.route_timer, R.id.route_status)) views.setViewVisibility(id, View.GONE)
      } else {
        storage(context).edit().putBoolean("empty", false).apply()
        views.setViewVisibility(R.id.route_quote, View.GONE)
        val boundary = render(views, route, now)
        // Non-wakeup: the widget never wakes a sleeping device or requests special access.
        try {
          if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
            alarms.setExact(AlarmManager.RTC, boundary, alarm)
          } else alarms.set(AlarmManager.RTC, boundary, alarm)
        } catch (_: SecurityException) {
          alarms.set(AlarmManager.RTC, boundary, alarm)
        }
      }
      manager.updateAppWidget(ids, views)
    }

    private fun render(views: RemoteViews, route: Route, now: Long): Long {
      val times = listOf(route.prep, route.exit, route.arrival)
      val stage = times.indexOfFirst { it > now }
      val clock = SimpleDateFormat("HH:mm", Locale.US)
      val dates = SimpleDateFormat("dd.MM.yyyy", Locale.US)
      val date = dates.format(route.arrival)
      val sameDay = dates.format(now) == date
      val title = if (sameDay) route.place else date.take(5) + " · " + route.place
      views.setTextViewText(R.id.route_place, title)
      views.setViewVisibility(R.id.route_steps, View.VISIBLE)
      views.setViewVisibility(R.id.route_status, View.VISIBLE)
      views.setImageViewResource(R.id.route_status, listOf(
        R.drawable.route_green, R.drawable.route_yellow, R.drawable.route_red
      )[stage])
      val remaining = times[stage] - now
      val live = stage < 2 && remaining < 24 * 60 * MINUTE
      views.setViewVisibility(R.id.route_timer, if (live) View.VISIBLE else View.GONE)
      views.setChronometerCountDown(R.id.route_timer, true)
      views.setChronometer(R.id.route_timer, SystemClock.elapsedRealtime() + remaining, null, live)
      views.setTextViewText(R.id.route_label, when {
        stage == 2 -> "Пора выходить"
        !live -> "Сборы " + dates.format(route.prep).take(5)
        stage == 0 -> " до сборов"
        else -> " до выхода"
      })
      val nodes = listOf(R.id.route_node0, R.id.route_node1, R.id.route_node2)
      val labels = listOf(R.id.route_time0, R.id.route_time1, R.id.route_time2)
      val names = listOf("Сборы", "Выход", "Встреча")
      for (i in times.indices) {
        views.setImageViewResource(nodes[i], when {
          i < stage -> R.drawable.route_done
          i == stage -> R.drawable.route_active
          else -> R.drawable.route_future
        })
        views.setTextViewText(labels[i], names[i] + " " + clock.format(times[i]))
      }
      listOf(R.id.route_line0, R.id.route_line1).forEachIndexed { i, id ->
        views.setInt(id, "setBackgroundColor", if (i < stage) 0xFFF19AAF.toInt() else 0xFFB7B0AA.toInt())
      }
      return if (!live && stage < 2) times[stage] - 24 * 60 * MINUTE + 1000 else times[stage]
    }
  }
}
