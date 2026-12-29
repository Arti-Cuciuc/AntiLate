import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import Animated, { type useAnimatedStyle } from 'react-native-reanimated';
import { useCalendarDrag } from '../hooks/use-calendar-drag';
import { useCalendarZoom } from '../hooks/use-calendar-zoom';
import { APP_TEXT } from '../constants/typography';
import type { Group } from '../types/group';
import type {
  CalendarSpan,
  CalendarItem,
  CalendarSlot,
  calendarDays,
} from '../utils/calendar';
import {
  GRID_TOP,
  gridTicks,
  GUTTER,
  type CalendarScroll,
  layoutDay,
  leadBefore,
  pixels,
  slotAt,
} from '../utils/calendar-grid';
import { formatEventDateLabel,
  formatResolvedDate, toLocalDateId } from '../utils/date';
import { formatMinutes, parseTime } from '../utils/time';
import { isCalendarActive } from '../utils/events';
import { ResizeMark, TimeBlock } from './calendar-block';
import { useTheme } from './theme-provider';
import { t } from '../i18n/translate';

type Props = {
  span: CalendarSpan;
  onZoom: (first: Date, span: CalendarSpan) => void;
  selectionStyle: ReturnType<
    typeof useAnimatedStyle<{ transform: { translateX: number }[] }>
  >;
  days: ReturnType<typeof calendarDays>;
  groups: Group[];
  bufferMinutes: number;
  now: Date;
  scrollState: RefObject<CalendarScroll>;
  onSlot: (slot: CalendarSlot) => void;
  onOpen: (item: CalendarItem) => void;
  onMove: (item: CalendarItem, slot: CalendarSlot) => void;
  onResize: (item: CalendarItem, duration: number) => void;
};

export function CalendarGrid({
  span,
  onZoom,
  selectionStyle,
  days,
  groups,
  bufferMinutes,
  now,
  scrollState,
  onSlot,
  onOpen,
  onMove,
  onResize,
}: Props) {
  const { colors } = useTheme();
  const [dragging, setDragging] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const today = toLocalDateId(now);
  const {
    viewport,
    preview,
    handlers: moveHandlers,
  } = useCalendarDrag(span, scroll, scrollState, onMove, onOpen);
  const { pinching, hourHeight, handlers } = useCalendarZoom(
    days[0].date,
    span,
    onZoom,
    viewport,
    scrollState,
  );
  const gridHeight = hourHeight * 24;
  const { hours, opacity } = gridTicks(hourHeight);
  useLayoutEffect(() => {
    scroll.current?.scrollTo({
      y: scrollState.current.offset,
      animated: false,
    });
  }, [hourHeight, scrollState]);
  const currentMinute = now.getHours() * 60 + now.getMinutes();

  return (
    <View ref={viewport} collapsable={false} className="flex-1" {...handlers}>
      <ScrollView
        ref={scroll}
        className="flex-1"
        scrollEnabled={!dragging && !pinching && !preview}
        removeClippedSubviews={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          if (!pinching)
            scrollState.current.offset = e.nativeEvent.contentOffset.y;
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          className="flex-row"
          style={{ marginTop: GRID_TOP, height: gridHeight }}
        >
          <View style={{ width: GUTTER }}>
            {hours.map((hour) => (
              <Text
                key={hour}
                className={APP_TEXT.small + ' absolute left-0 text-muted'}
                style={{
                  top: hour * hourHeight - 7,
                  opacity: hour % 2 ? opacity : 1,
                }}
              >
                {formatMinutes(hour * 60)}
              </Text>
            ))}
          </View>
          {!preview && (
            <View
              pointerEvents="none"
              className="absolute inset-y-0 right-0"
              style={{ left: GUTTER }}
            >
              <Animated.View
                className="h-full bg-ink opacity-[0.035]"
                style={[{ width: `${100 / span}%` }, selectionStyle]}
              />
            </View>
          )}
          {days.map((day, column) => (
            <View key={day.id} className="flex-1 border-l border-divider">
              {day.id === preview?.slot.eventDate && (
                <View
                  pointerEvents="none"
                  className="absolute inset-0 bg-ink opacity-[0.035]"
                />
              )}
              {/* One stationary hit plane per day; a press animation would shift tap coordinates. */}
              <Pressable
                className="absolute inset-0"
                accessibilityRole="button"
                accessibilityLabel={t('Добавить запись на {date}', { date: formatResolvedDate(day.date) })}
                onPress={(e) => {
                  const y = e.nativeEvent.locationY;
                  onSlot({
                    eventDate: day.id,
                    arrivalTime: formatMinutes(
                      Number.isFinite(y) ? slotAt(y, hourHeight) : 540,
                    ),
                  });
                }}
              >
                <View pointerEvents="none" className="absolute inset-0">
                  {hours.map((hour) => (
                    <View
                      key={hour}
                      className="absolute inset-x-0 border-t border-divider"
                      style={{
                        top: hour * hourHeight,
                        opacity: hour % 2 ? opacity : 1,
                      }}
                    />
                  ))}
                </View>
              </Pressable>
              {layoutDay(day.entries).map((block) => {
                const item = block.item;
                const past = item.kind !== 'note' && !isCalendarActive(item, now);
                const accent =
                  item.kind === 'note' || past
                    ? colors.muted
                    : item.kind === 'reminder'
                      ? colors.wine
                      : (groups.find((g) => g.id === item.groupId)?.color ??
                        colors.ink);
                const lead = past ? null : leadBefore(item, block.start, bufferMinutes);
                return (
                  <Fragment key={item.id}>
                  {lead && preview?.item.id !== item.id && (
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: `${(100 * block.lane) / block.lanes}%`,
                        marginLeft: 4,
                        width: 3,
                        top: pixels(lead.from, hourHeight),
                        height: pixels(block.start - lead.from, hourHeight),
                      }}
                    >
                      {/* Faint: preparation. Stronger: on the way. */}
                      <View style={{ height: pixels(lead.exit - lead.from, hourHeight), backgroundColor: accent, opacity: 0.3 }} />
                      <View style={{ flex: 1, backgroundColor: accent, opacity: 0.7 }} />
                    </View>
                  )}
                  <TimeBlock
                    block={block}
                    past={past}
                    hourHeight={hourHeight}
                    moveHandlers={moveHandlers(item, column, accent)}
                    moving={preview?.item.id === item.id}
                    accent={accent}
                    compact={days.length >= 4}
                    onOpen={onOpen}
                    onResize={onResize}
                    setDragging={setDragging}
                  />
                  </Fragment>
                );
              })}
              {day.id === today && (
                <View
                  pointerEvents="none"
                  className="absolute inset-x-0 z-10 h-px bg-wine"
                  style={{ top: pixels(currentMinute, hourHeight) }}
                >
                  <View className="absolute -left-[3px] -top-[3px] h-[7px] w-[7px] rounded-full bg-wine" />
                </View>
              )}
            </View>
          ))}
          {preview && (
            <View
              pointerEvents="none"
              className="absolute inset-y-0 right-0 z-20"
              style={{ left: GUTTER }}
            >
              <View
                className="absolute overflow-hidden rounded-lg border-2 bg-canvas"
                style={{
                  left: `${(100 * Math.max(0, Math.min(span - 1, preview.column))) / span}%`,
                  width: `${100 / span}%`,
                  top: pixels(parseTime(preview.slot.arrivalTime)!, hourHeight),
                  height: Math.max(
                    17,
                    pixels(preview.item.durationMinutes ?? 60, hourHeight) - 3,
                  ),
                  maxHeight: Math.max(
                    17,
                    gridHeight -
                      pixels(parseTime(preview.slot.arrivalTime)!, hourHeight),
                  ),
                  borderColor: preview.error ? colors.error : preview.accent,
                }}
              >
                <View
                  className="absolute inset-0"
                  style={{ backgroundColor: preview.accent, opacity: 0.2 }}
                />
                <Text
                  numberOfLines={pixels(preview.item.durationMinutes ?? 60, hourHeight) >= 56 ? 2 : 1}
                  ellipsizeMode="tail"
                  className={(span >= 4 ? APP_TEXT.small : APP_TEXT.mediumStrong) + ' px-1 pt-1 text-ink'}
                >
                  {preview.item.place}
                </Text>
                <ResizeMark />
              </View>
            </View>
          )}
        </View>
      </ScrollView>
      {preview && (
        <View
          pointerEvents="none"
          className="absolute top-2 self-center rounded-full bg-action px-4 py-2"
        >
          <Text className={APP_TEXT.mediumStrong + ' text-on-action'}>
            {preview.column < 0 ? '← ' : ''}
            {formatEventDateLabel(preview.slot.eventDate, now)} ·{' '}
            {preview.slot.arrivalTime}
            {preview.column >= span ? ' →' : ''}
            {preview.error ? ' · ' + preview.error : ''}
          </Text>
        </View>
      )}
    </View>
  );
}
