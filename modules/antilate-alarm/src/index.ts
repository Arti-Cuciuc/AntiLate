import { requireOptionalNativeModule } from 'expo';

type AntiLateAlarmNativeModule = {
  setLauncherDark?(dark: boolean): Promise<void>;
  updateRouteWidget?(schedule: string): Promise<void>;
  hasVibrator(): boolean;
  canUseFullScreenIntent(): boolean;
  openFullScreenIntentSettings(): Promise<void>;
  startAlarmVibration(): boolean;
  stopAlarmVibration(): void;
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

export function startAlarmVibration() {
  return nativeModule?.startAlarmVibration() ?? false;
}

export function stopAlarmVibration() {
  nativeModule?.stopAlarmVibration();
}
