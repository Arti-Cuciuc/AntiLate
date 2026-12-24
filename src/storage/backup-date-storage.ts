import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKUP_DATE_KEY = '@antilate/last-backup/v1';

export async function loadBackupDate(): Promise<Date | null> {
  const value = await AsyncStorage.getItem(BACKUP_DATE_KEY);
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

export async function saveBackupDate(date: Date) {
  await AsyncStorage.setItem(BACKUP_DATE_KEY, date.toISOString());
}
