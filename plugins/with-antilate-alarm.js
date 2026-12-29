const fs = require('node:fs/promises');
const path = require('node:path');
const {
  AndroidConfig,
  createRunOncePlugin,
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
} = require('expo/config-plugins');

function withAntiLateAlarm(config) {
  // Room and WorkManager instantiate these classes by reflection in release builds.
  config = withDangerousMod(config, ['android', async (mod) => {
    const file = path.join(mod.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
    const existing = await fs.readFile(file, 'utf8');
    const rules = [
      '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
      '-keep class * extends androidx.work.InputMerger { <init>(); }',
    ];
    const missing = rules.filter(rule => !existing.includes(rule));
    if (missing.length) {
      await fs.appendFile(file, '\n# AntiLate: preserve WorkManager startup constructors\n' + missing.join('\n') + '\n');
    }
    return mod;
  }]);

  // The language can be changed inside the app, so Google Play must deliver all of them.
  config = withAppBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes('AntiLate: keep every language')) {
      mod.modResults.contents +=
        '\n// AntiLate: keep every language\nandroid {\n  bundle {\n    language {\n      enableSplit = false\n    }\n  }\n}\n';
    }
    return mod;
  });

  return withAndroidManifest(config, (manifestConfig) => {
    manifestConfig.modResults.manifest.$['xmlns:tools'] =
      'http://schemas.android.com/tools';
    const mainApplication =
      AndroidConfig.Manifest.getMainApplicationOrThrow(
        manifestConfig.modResults,
      );
    const activities = mainApplication.activity ?? [];
    const mainActivity = activities.find((activity) =>
      (activity['intent-filter'] ?? []).some((intentFilter) =>
        (intentFilter.category ?? []).some(
          (category) =>
            category.$?.['android:name'] ===
            'android.intent.category.LAUNCHER',
        ),
      ),
    );

    if (mainActivity) {
      mainActivity.$['android:showWhenLocked'] = 'true';
      mainActivity.$['android:turnScreenOn'] = 'true';
      // Only launcher entries switch. MainActivity remains enabled for alarms and links.
      const filters = mainActivity['intent-filter'];
      const launcher = filters.find(filter => filter.category?.some(
        category => category.$['android:name'] === 'android.intent.category.LAUNCHER',
      ));
      mainActivity['intent-filter'] = filters.filter(filter => filter !== launcher);
      mainApplication['activity-alias'] = [
        ...(mainApplication['activity-alias'] ?? []),
        ...['Dark', 'Light'].map(variant => {
          const icon = variant === 'Dark' ? '@mipmap/ic_launcher' : '@mipmap/antilate_light';
          return {
            $: {
              'android:name': '.Launcher' + variant,
              'android:targetActivity': mainActivity.$['android:name'],
              'android:enabled': String(variant === 'Dark'),
              'android:exported': 'true',
              'android:icon': icon,
              'android:roundIcon': icon,
            },
            'intent-filter': [launcher],
          };
        }),
      ];
    }

    const services = mainApplication.service ?? [];
    let foregroundService = services.find(
      (service) =>
        service.$?.['android:name'] === 'app.notifee.core.ForegroundService',
    );

    if (!foregroundService) {
      foregroundService = {
        $: {
          'android:name': 'app.notifee.core.ForegroundService',
        },
      };
      services.push(foregroundService);
      mainApplication.service = services;
    }

    foregroundService.$['android:foregroundServiceType'] = 'specialUse';
    foregroundService.$['tools:replace'] = 'android:foregroundServiceType';
    foregroundService.property = [
      {
        $: {
          'android:name': 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE',
          'android:value': 'user_created_time_critical_departure_alarm',
        },
      },
    ];

    return manifestConfig;
  });
}

module.exports = createRunOncePlugin(
  withAntiLateAlarm,
  'with-antilate-alarm',
  '1.0.0',
);
