import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { MotionView } from '../components/motion/motion-view';
import { MotionPressable } from '../components/motion/motion-pressable';
import { useAppReducedMotion } from '../components/motion/motion-provider';
import { MOTION_TIMING } from '../constants/motion';
import { AppNavigationIsland, CalendarShortcut } from '../components/app-navigation-island';
import { CountdownCard } from '../components/CountdownCard';
import { EmptyStateArrow } from '../components/EmptyStateArrow';
import { EventCard } from '../components/EventCard';
import { GroupFilter, type GroupFilterValue } from '../components/group-filter';
import { useTheme } from '../components/theme-provider';
import { ALL_GROUPS_FILTER_ID, UNGROUPED_FILTER_ID } from '../constants/groups';
import { APP_NAV_HEIGHT, getAppContentTop, PAGE_GUTTER } from '../constants/layout';
import { SCHEDULE_FILTER_ID } from '../constants/templates';
import { APP_TEXT } from '../constants/typography';
import { useCurrentTime } from '../hooks/use-current-time';
import type { DisplayEvent } from '../types/display-event';
import type { DepartureMarks } from '../types/notification';
import type { Group } from '../types/group';
import type { MeetingTemplate } from '../types/template';
import { withBuffer } from '../utils/buffer';
import { cn } from '../utils/cn';
import { formatEventDateLabel } from '../utils/date';
import { isFutureEvent, sortEventsByDeparture } from '../utils/events';
import { getDeparture } from '../utils/departures';
import { getGroup } from '../utils/groups';
import { getNextRecurringEvents } from '../utils/templates';
import { t } from '../i18n/translate';

type HomeScreenProps = {
  groups: Group[];
  events: DisplayEvent[];
  templates: MeetingTemplate[];
  remindersExpanded: boolean;
  departures: DepartureMarks;
  bufferMinutes: number;
  onDepartedChange: (event: DisplayEvent, left: boolean) => void;
  onCalendarPress: () => void;
  onAddPress: () => void;
  onEventPress: (event: DisplayEvent) => void;
  onSettingsPress: () => void;
  onToggleReminders: () => void;
};

export function HomeScreen({
  groups,
  events,
  templates,
  remindersExpanded,
  departures,
  bufferMinutes,
  onDepartedChange,
  onCalendarPress,
  onAddPress,
  onEventPress,
  onSettingsPress,
  onToggleReminders,
}: HomeScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useAppReducedMotion();
  const { width } = useWindowDimensions();
  const scrollViewRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const navigationCollapseProgress = useSharedValue(0);
  const isNavigationCollapsed = useSharedValue(false);
  const currentTime = useCurrentTime();
  const isNarrow = width < 360;
  const [emptyLayout, setEmptyLayout] = useState({ height: 0, width: 0 });
  const [selectedGroup, setSelectedGroup] =
    useState<GroupFilterValue>(ALL_GROUPS_FILTER_ID);
  const recurringEvents = useMemo(
    () => getNextRecurringEvents(templates, currentTime)
      .map((event) => withBuffer(event, bufferMinutes)),
    [bufferMinutes, currentTime, templates],
  );
  const displayEvents = useMemo(
    () => [
      ...events
        .filter((event) => event.kind !== 'reminder' && isFutureEvent(event, currentTime))
        .map((event) => withBuffer(event, bufferMinutes)),
      ...recurringEvents,
    ],
    [bufferMinutes, events, recurringEvents, currentTime],
  );
  const reminders = useMemo(
    () =>
      sortEventsByDeparture(
        events.filter(
          (event) =>
            event.kind === 'reminder' && isFutureEvent(event, currentTime),
        ),
      ),
    [currentTime, events],
  );
  const sortedEvents = useMemo(
    () => sortEventsByDeparture(displayEvents),
    [displayEvents],
  );
  const showSchedule = recurringEvents.length > 0;
  const isEmpty = displayEvents.length === 0 && reminders.length === 0;
  const groupIds = useMemo(
    () => new Set(groups.map((group) => group.id)),
    [groups],
  );
  const showUngrouped = useMemo(
    () =>
      displayEvents.some(
        (event) => event.groupId === null || !groupIds.has(event.groupId),
      ),
    [displayEvents, groupIds],
  );
  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {
      [ALL_GROUPS_FILTER_ID]: displayEvents.length,
      [SCHEDULE_FILTER_ID]: recurringEvents.length,
    };

    for (const event of displayEvents) {
      const key =
        event.groupId !== null && groupIds.has(event.groupId)
          ? event.groupId
          : UNGROUPED_FILTER_ID;

      counts[key] = (counts[key] ?? 0) + 1;
    }

    return counts;
  }, [displayEvents, groupIds, recurringEvents.length]);
  const visibleEvents = useMemo(() => {
    if (selectedGroup === ALL_GROUPS_FILTER_ID) {
      return sortedEvents;
    }

    if (selectedGroup === UNGROUPED_FILTER_ID) {
      return sortedEvents.filter(
        (event) => event.groupId === null || !groupIds.has(event.groupId),
      );
    }

    if (selectedGroup === SCHEDULE_FILTER_ID) {
      return sortedEvents.filter((event) => event.recurringTemplateId);
    }

    return sortedEvents.filter((event) => event.groupId === selectedGroup);
  }, [groupIds, selectedGroup, sortedEvents]);

  useEffect(() => {
    if (
      (selectedGroup === UNGROUPED_FILTER_ID && !showUngrouped) ||
      (selectedGroup === SCHEDULE_FILTER_ID && !showSchedule) ||
      (selectedGroup !== ALL_GROUPS_FILTER_ID &&
        selectedGroup !== SCHEDULE_FILTER_ID &&
        selectedGroup !== UNGROUPED_FILTER_ID &&
        !groupIds.has(selectedGroup))
    ) {
      setSelectedGroup(ALL_GROUPS_FILTER_ID);
    }
  }, [groupIds, selectedGroup, showSchedule, showUngrouped]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: ({ contentOffset }) => {
      if (!isNavigationCollapsed.value && contentOffset.y > 12) {
        isNavigationCollapsed.value = true;
        navigationCollapseProgress.value = withTiming(1, {
          ...MOTION_TIMING,
          duration: reducedMotion ? 0 : MOTION_TIMING.duration,
        });
      } else if (isNavigationCollapsed.value && contentOffset.y <= 0) {
        isNavigationCollapsed.value = false;
        navigationCollapseProgress.value = withTiming(0, {
          ...MOTION_TIMING,
          duration: reducedMotion ? 0 : MOTION_TIMING.duration,
        });
      }
    },
  });

  return (
    <View className="flex-1 bg-paper">
      <Animated.ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: isEmpty
            ? Math.max(insets.bottom + 30, 44)
            : insets.bottom + APP_NAV_HEIGHT + 2 * PAGE_GUTTER,
          paddingTop: getAppContentTop(insets.top),
        }}
        onScroll={scrollHandler}
        ref={scrollViewRef}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View
          className={cn(
            'w-full max-w-[596px] self-center px-[18px]',
            isEmpty && 'flex-1',
          )}
          onLayout={
            isEmpty
              ? ({ nativeEvent }) => {
                  const { height, width: layoutWidth } = nativeEvent.layout;
                  setEmptyLayout({ height, width: layoutWidth });
                }
              : undefined
          }
        >
          {isEmpty ? (
            <>
              <EmptyStateArrow
                height={emptyLayout.height}
                width={emptyLayout.width}
              />
              <MotionView className="relative flex-1 items-center justify-center">
                <Text
                  className={cn(
                    APP_TEXT.medium,
                    'max-w-[280px] text-center text-muted',
                  )}
                >
                  {t('Создайте первую встречу\nили напоминание')}
                </Text>
              </MotionView>
            </>
          ) : (
            <>
              {sortedEvents.length > 0 && (
                <CountdownCard
                  key={sortedEvents[0].id}
                  event={sortedEvents[0]}
                  leftAt={getDeparture(departures, sortedEvents[0])?.leftAt}
                  onDepartedChange={onDepartedChange}
                />
              )}
              {reminders.length > 0 && (
                <View className={cn(sortedEvents.length > 0 && 'mt-[18px]')}>
                  <MotionPressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Напоминания, количество: {length}', { length: reminders.length })}
                    accessibilityState={{ expanded: remindersExpanded }}
                    accessibilityHint={
                      remindersExpanded
                        ? t('Свернуть список')
                        : t('Развернуть список')
                    }
                    className="min-h-[44px] flex-row items-center justify-between gap-3"
                    onPress={onToggleReminders}
                  >
                    <Text className={cn(APP_TEXT.large, 'flex-1 text-ink')}>
                      {t('Напоминания')}
                    </Text>
                    <View className="flex-row items-center gap-2">
                      <Text
                        className={cn(
                          APP_TEXT.mediumStrong,
                          'text-muted tabular-nums',
                        )}
                      >
                        {reminders.length}
                      </Text>
                      <Svg width={16} height={16} viewBox="0 0 16 16">
                        <Path
                          d={
                            remindersExpanded ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4'
                          }
                          fill="none"
                          stroke={colors.ink}
                          strokeWidth={1.75}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </View>
                  </MotionPressable>
                  {remindersExpanded && (
                    <View className="mt-2 gap-3">
                      {reminders.map((reminder) => (
                        <MotionPressable
                          key={reminder.id}
                          accessibilityRole="button"
                          className="min-h-[68px] flex-row items-center gap-3 rounded-[18px] border-[1.5px] border-outline bg-canvas px-4 py-3"
                          onPress={() => onEventPress(reminder)}
                        >
                          <View className="flex-1">
                            <Text
                              className={cn(APP_TEXT.mediumStrong, 'text-ink')}
                              numberOfLines={2}
                            >
                              {reminder.place}
                            </Text>
                            {reminder.detail && (
                              <Text
                                className={cn(
                                  APP_TEXT.small,
                                  'mt-1 text-muted',
                                )}
                                numberOfLines={1}
                              >
                                {reminder.detail}
                              </Text>
                            )}
                          </View>
                          <View className="items-end">
                            <Text
                              className={cn(
                                APP_TEXT.large,
                                'text-ink tabular-nums',
                              )}
                            >
                              {reminder.arrivalTime}
                            </Text>
                            <Text className={cn(APP_TEXT.small, 'text-muted')}>
                              {formatEventDateLabel(
                                reminder.eventDate,
                                currentTime,
                              )}
                            </Text>
                          </View>
                        </MotionPressable>
                      ))}
                    </View>
                  )}
                </View>
              )}
              {sortedEvents.length > 0 && (
                <>
                  <View className="mt-[18px] border-y-[1.5px] border-divider py-3">
                    <GroupFilter
                      counts={groupCounts}
                      groups={groups}
                      onChange={setSelectedGroup}
                      showSchedule={showSchedule}
                      showUngrouped={showUngrouped}
                      value={selectedGroup}
                    />
                  </View>
                  {visibleEvents.length > 0 ? (
                    <View className="mt-[18px] gap-[18px]">
                      {visibleEvents.map((event) => (
                        <MotionView key={event.id}>
                          <EventCard
                            compact={isNarrow}
                            currentDate={currentTime}
                            event={event}
                            group={getGroup(groups, event.groupId)}
                            onPress={() => onEventPress(event)}
                          />
                        </MotionView>
                      ))}
                    </View>
                  ) : (
                    <MotionView className="mt-[18px] min-h-[150px] items-center justify-center px-6">
                      <Text
                        className={cn(
                          APP_TEXT.medium,
                          'text-center text-muted',
                        )}
                      >
                        {t('В этой группе пока нет встреч')}
                      </Text>
                    </MotionView>
                  )}
                </>
              )}
            </>
          )}
        </View>
      </Animated.ScrollView>
      <CalendarShortcut onPress={onCalendarPress} />
      <AppNavigationIsland
        collapseProgress={navigationCollapseProgress}
        onAddPress={onAddPress}
        onHomePress={() =>
          scrollViewRef.current?.scrollTo({ animated: !reducedMotion, y: 0 })
        }
        onSettingsPress={onSettingsPress}
      />
    </View>
  );
}
