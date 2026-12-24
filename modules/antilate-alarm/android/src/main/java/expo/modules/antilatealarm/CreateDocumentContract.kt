package expo.modules.antilatealarm

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import expo.modules.kotlin.activityresult.AppContextActivityResultContract

/** Asks Android where to create a JSON file; null means the user closed the dialog. */
internal class CreateDocumentContract : AppContextActivityResultContract<String, Uri?> {
  override fun createIntent(context: Context, input: String): Intent =
    Intent(Intent.ACTION_CREATE_DOCUMENT)
      .addCategory(Intent.CATEGORY_OPENABLE)
      .setType("application/json")
      .putExtra(Intent.EXTRA_TITLE, input)

  override fun parseResult(input: String, resultCode: Int, intent: Intent?): Uri? =
    if (resultCode == Activity.RESULT_OK) intent?.data else null
}
