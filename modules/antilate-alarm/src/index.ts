import { requireOptionalNativeModule } from 'expo';

type AntiLateAlarmNativeModule = {
  setLauncherDark?(dark: boolean): Promise<void>;
  updateRouteWidget?(schedule: string): Promise<void>;
  hasVibrator(): boolean;
  canUseFullScreenIntent(): boolean;
  openFullScreenIntentSettings(): Promise<void>;
  canOpenOverApps?(): boolean;
  openOverAppsSettings?(): Promise<void>;
  openAlarmScreen?(): boolean;
  leaveAlarmScreen?(interrupted: boolean): boolean;
  startAlarmVibration(): boolean;
  stopAlarmVibration(): void;
  saveTextFile?(name: string, text: string): Promise<boolean>;
};

const nativeModule =
  requireOptionalNativeModule<AntiLateAlarmNativeModule>('AntiLateAlarm');

export function hasNativeAlarmSupport() {
  return nativeModule !== null;
}

export async function setLauncherDark(dark: boolean) {
  await nativeModule?.setLauncherDark?.(dark);
}

export function syncRouteWidget(schedule: () => string) {
  nativeModule?.updateRouteWidget?.(schedule()).catch(() => {
    if (__DEV__) console.warn('Не удалось обновить виджет');
  });
}

export function hasVibrator() {
  return nativeModule?.hasVibrator() ?? false;
}

export function canUseFullScreenIntent() {
  return nativeModule?.canUseFullScreenIntent() ?? false;
}

export async function openFullScreenIntentSettings() {
  await nativeModule?.openFullScreenIntentSettings();
}

export function canOpenOverApps() {
  return nativeModule?.canOpenOverApps?.() ?? false;
}

export async function openOverAppsSettings() {
  await nativeModule?.openOverAppsSettings?.();
}

/** Returns true only when the alarm interrupted another app or the home screen. */
export function openAlarmScreen() {
  return nativeModule?.openAlarmScreen?.() ?? false;
}

/** Steps back to the interrupted app, or to the lock screen when locked. */
export function leaveAlarmScreen(interrupted: boolean) {
  nativeModule?.leaveAlarmScreen?.(interrupted);
}

export function startAlarmVibration() {
  return nativeModule?.startAlarmVibration() ?? false;
}

export function stopAlarmVibration() {
  nativeModule?.stopAlarmVibration();
}

export function canSaveTextFile() {
  return Boolean(nativeModule?.saveTextFile);
}

/** Opens the system "save as" dialog. Resolves to false when the user closes it. */
export async function saveTextFile(name: string, text: string) {
  if (!nativeModule?.saveTextFile) throw new Error('File saving is unavailable');
  return nativeModule.saveTextFile(name, text);
}
