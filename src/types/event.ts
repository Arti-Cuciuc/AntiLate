export type EventState = 'active' | 'planned';

export type DateChoice = 'today' | 'tomorrow' | 'custom';

export type PlannedEvent = {
  archivedRepeat?: true;
  kind?: 'meeting' | 'reminder';
  id: string;
  durationMinutes?: number;
  place: string;
  detail?: string;
  eventDate?: string;
  arrivalTime: string;
  leaveTime: string;
  travelMinutes: number;
  preparationMinutes: number;
  state: EventState;
  groupId: string | null;
};
