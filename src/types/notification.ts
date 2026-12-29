export type AlarmStage =
  | 'preparation'
  | 'midpoint'
  | 'departure'
  | 'reminder'
  | 'test';

export type AlarmAction = 'acknowledge' | 'snooze' | 'left';

export type AlarmSource = 'event' | 'recurring' | 'test';

export type AlarmPayload = {
  notificationId: string;
  eventId: string;
  source: AlarmSource;
  recurringTemplateId?: string;
  stage: AlarmStage;
  place: string;
  detail?: string;
  eventDate: string;
  arrivalTime: string;
  arrivalTimestamp: number;
  preparationTimestamp: number;
  departureTimestamp: number;
  midpointTimestamp: number;
};

export type ScheduledNotificationPlan = {
  eventId: string;
  fingerprint: string;
  channelId: string;
  source: Exclude<AlarmSource, 'test'>;
  recurringTemplateId?: string;
  templateFingerprint?: string;
  departureTimestamp: number;
  // The user has already left; signals are cancelled but the departure can be undone.
  departed?: boolean;
  preparationNotificationId?: string;
  midpointNotificationId?: string;
  departureNotificationId?: string;
  reminderNotificationId?: string;
};

/** Bound to the planned slot, so moving the meeting clears the mark. */
export type DepartureMark = { slot: string; leftAt: number };
export type DepartureMarks = Record<string, DepartureMark>;

export type NotificationStorageState = {
  departures: DepartureMarks;
  plans: Record<string, ScheduledNotificationPlan>;
  activeAlarm: AlarmPayload | null;
  soundEnabled: boolean;
  bufferMinutes: number;
  // Language of the texts inside the scheduled notifications.
  language?: string;
};

export type NotificationCapabilities = {
  supported: boolean;
  notificationsEnabled: boolean;
  exactAlarmsEnabled: boolean;
  fullScreenEnabled: boolean;
  overAppsEnabled: boolean;
  batteryOptimizationEnabled: boolean;
  channelEnabled: boolean;
  hasVibrator: boolean;
};
