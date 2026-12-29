package expo.modules.antilatealarm

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

class NewReminderTileService : TileService() {
  override fun onStartListening() {
    super.onStartListening()
    qsTile?.apply {
      state = Tile.STATE_ACTIVE
      label = localized(this@NewReminderTileService).getString(R.string.antilate_tile_label)
      updateTile()
    }
  }

  override fun onClick() {
    if (isLocked) {
      unlockAndRun { openReminderForm() }
    } else {
      openReminderForm()
    }
  }

  private fun openReminderForm() {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("antilate://new-reminder"))
      .setClassName(packageName, "$packageName.MainActivity")
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      val action = PendingIntent.getActivity(
        this,
        0,
        intent,
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
      )
      startActivityAndCollapse(action)
    } else {
      @Suppress("DEPRECATION")
      startActivityAndCollapse(intent)
    }
  }
}
