import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MOTION_TIMING } from '../constants/motion';
import { useAppReducedMotion } from '../components/motion/motion-provider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CalendarComposer,
  type CreateFromCalendar,
} from '../components/calendar-composer';
import { MotionPressable as Button } from '../components/motion/motion-pressable';
import { ScheduleDatePicker } from '../components/schedule-date-picker';
import { MotionModal } from '../components/motion/motion-modal';
import { CalendarGrid } from '../components/calendar-grid';
import { GUTTER, type CalendarScroll } from '../utils/calendar-grid';
import { useTheme } from '../components/theme-provider';
import Svg, { Path } from 'react-native-svg';
import { APP_TEXT } from '../constants/typography';
import { useCurrentTime } from '../hooks/use-current-time';
import type { DisplayEvent } from '../types/display-event';
import type { Group } from '../types/group';
import type { MeetingTemplate } from '../types/template';
import {
  calendarDays,
  localDay,
  type CalendarSpan,
  type CalendarItem,
  type CalendarNote,
  type CalendarSlot,
} from '../utils/calendar';
import { addDays, formatResolvedDate, toLocalDateId } from '../utils/date';
import {
  TEMPLATE_WEEKDAY_SHORT_LABELS,
  TEMPLATE_WEEKDAYS,
} from '../utils/templates';

function CalendarArrow({ direction }: { direction: 'back' | 'left' | 'right' }) {
  const { colors } = useTheme();
  const paths = {
    back: 'M21 12H3 M10 5L3 12l7 7',
    left: 'M15 6l-6 6 6 6',
    right: 'M9 6l6 6-6 6',
  };
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d={paths[direction]} stroke={colors.ink} strokeWidth={2}
        strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

type Props = {
  selected: Date;
  span: CalendarSpan;
  bufferMinutes: number;
  onSpan: (span: CalendarSpan) => void;
  onMove: (item: CalendarItem, slot: CalendarSlot) => void;
  onResize: (item: CalendarItem, duration: number) => void;
  scrollState: RefObject<CalendarScroll>;
  events: DisplayEvent[];
  groups: Group[];
  templates: MeetingTemplate[];
  notes: CalendarNote[];
  onSelect: (date: Date) => void;
  onBack: () => void;
  onEdit: (event: DisplayEvent) => void;
  onCreate: CreateFromCalendar;
  onSaveNote: (note: CalendarNote) => void;
  onDeleteNote: (id: string) => void;
};

export function CalendarScreen({
  selected,
  span,
  bufferMinutes,
  onSpan,
  scrollState,
  onMove,
  onResize,
  events,
  groups,
  templates,
  notes,
  onSelect,
  onBack,
  onEdit,
  onCreate,
  onSaveNote,
  onDeleteNote,
}: Props) {
  const [picking, setPicking] = useState(false);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const now = useCurrentTime();
  const [composer, setComposer] = useState<{
    slot: CalendarSlot;
    note?: CalendarNote;
  } | null>(null);
  const days = calendarDays(selected, events, templates, notes, now, span);
  const [first, last] = [days[0].date, days[span - 1].date];
  const sameMonth = first.getMonth() === last.getMonth();
  const range =
    span === 1
      ? formatResolvedDate(first)
      : (sameMonth ? first.getDate() : formatResolvedDate(first)) +
        (sameMonth ? '–' : ' – ') +
        formatResolvedDate(last);
  const today = toLocalDateId(now);
  const [focus, setFocus] = useState<string>(() => toLocalDateId(selected));
  const selectedId = days.some((day) => day.id === focus)
    ? focus
    : toLocalDateId(selected);
  const index = days.findIndex((day) => day.id === selectedId);
  const reduced = useAppReducedMotion();
  const [width, setWidth] = useState(0);
  const column = width / span;
  const pill = Math.min(90, column * 0.96);
  const position = useSharedValue(index);
  const previousSpan = useRef(span);
  useLayoutEffect(() => {
    position.value =
      reduced || previousSpan.current !== span
        ? index
        : withTiming(index, MOTION_TIMING);
    previousSpan.current = span;
  }, [index, span, reduced, position]);
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value * column }],
  }));
  // Counter-translate the text inside the mask so only the covered letters invert.
  const mask = useAnimatedStyle(() => ({
    transform: [{ translateX: -position.value * column }],
  }));
  function dayLabel(day: (typeof days)[number], inverted: boolean) {
    const weekday =
      TEMPLATE_WEEKDAY_SHORT_LABELS[
        TEMPLATE_WEEKDAYS[(day.date.getDay() + 6) % 7]
      ];
    return (
      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        className={span >= 6 ? APP_TEXT.small : APP_TEXT.mediumStrong}
        style={{
          width: width ? pill : '96%',
          includeFontPadding: false,
          textAlign: 'center',
          color: inverted
            ? colors.onAction
            : day.id === today
              ? colors.wine
              : colors.ink,
        }}
      >
        {weekday} {day.date.getDate()}
      </Text>
    );
  }
  function jumpTo(date: Date) {
    setFocus(toLocalDateId(date));
    onSelect(date);
  }
  function navigate(step: number) {
    const next = addDays(first, step);
    setFocus(toLocalDateId(addDays(next, Math.max(0, index))));
    onSelect(next);
  }
  function zoom(date: Date, nextSpan: CalendarSpan) {
    const lastId = toLocalDateId(addDays(date, nextSpan - 1));
    const firstId = toLocalDateId(date);
    setFocus(
      selectedId < firstId
        ? firstId
        : selectedId > lastId
          ? lastId
          : selectedId,
    );
    onSelect(date);
    onSpan(nextSpan);
  }
  function openItem(item: CalendarItem) {
    if (item.kind === 'note') setComposer({ slot: item, note: item });
    else onEdit(item);
  }

  return (
    <View
      className="w-full max-w-[596px] flex-1 self-center bg-paper px-[18px]"
      style={{
        paddingTop: Math.max(insets.top + 14, 30),
        paddingBottom: insets.bottom + 6,
      }}
    >
      <View className="flex-row items-center gap-2">
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          className={APP_TEXT.large + ' flex-1 text-ink'}
        >
          Календарь
        </Text>
        {!days.some((day) => day.id === today) && (
          <Button
            accessibilityRole="button"
            accessibilityLabel="Вернуться к сегодня"
            className="h-[45px] items-center justify-center rounded-full bg-action px-4"
            onPress={() => jumpTo(now)}
          >
            <Text className={APP_TEXT.mediumStrong + ' text-on-action'}>Сегодня</Text>
          </Button>
        )}
        <Button
          accessibilityLabel="Назад"
          accessibilityRole="button"
          className="h-[45px] w-[45px] items-center justify-center rounded-full border-[2.5px] border-outline"
          onPress={onBack}
        >
          <CalendarArrow direction="back" />
        </Button>
      </View>
      <View className="my-2 flex-row items-center">
        <Button
          className="h-11 w-[45px] items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="На день назад"
          onPress={() => navigate(-1)}
        >
          <CalendarArrow direction="left" />
        </Button>
        <Text
          className={APP_TEXT.mediumStrong + ' flex-1 py-3 text-center text-ink'}
          onPress={() => setPicking(true)}
          accessibilityRole="adjustable"
          accessibilityLabel={range}
          accessibilityHint="Нажмите, чтобы выбрать дату. Сведите или разведите два пальца на сетке, чтобы изменить число дней"
          accessibilityValue={{ min: 1, max: 7, now: span }}
          accessibilityActions={[{ name: 'activate' }, { name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === 'activate') return setPicking(true);
            const step = nativeEvent.actionName === 'increment' ? 1 : -1;
            zoom(first, Math.min(7, Math.max(1, span + step)) as CalendarSpan);
          }}
          numberOfLines={2}
          adjustsFontSizeToFit
        >
          {range}
          {last.getFullYear() !== now.getFullYear()
            ? ' · ' + last.getFullYear()
            : ''}
          {' ▾'}
        </Text>
        <Button
          className="h-11 w-[45px] items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="На день вперёд"
          onPress={() => navigate(1)}
        >
          <CalendarArrow direction="right" />
        </Button>
      </View>
      <View
        className="flex-row items-center border-b border-divider pb-2"
        style={{ paddingLeft: GUTTER }}
      >
        <View
          className="flex-1 flex-row items-center"
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        >
          {days.map((day) => (
            <Button
              key={day.id}
              accessibilityRole="button"
              accessibilityState={{ selected: day.id === selectedId }}
              accessibilityLabel={formatResolvedDate(day.date)}
              className="h-11 flex-1 items-center justify-center"
              onPress={() => setFocus(day.id)}
            >
              {dayLabel(day, false)}
            </Button>
          ))}
          {width > 0 && (
            <Animated.View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                {
                  position: 'absolute',
                  top: span >= 6 ? 8 : 5,
                  left: (column - pill) / 2,
                  width: pill,
                  height: span >= 6 ? 28 : 34,
                  borderRadius: 20,
                  overflow: 'hidden',
                  justifyContent: 'center',
                  backgroundColor: colors.action,
                },
                slide,
              ]}
            >
              <Animated.View
                style={[
                  { width, flexDirection: 'row', left: (pill - column) / 2 },
                  mask,
                ]}
              >
                {days.map((day) => (
                  <View
                    key={day.id}
                    style={{ width: column, alignItems: 'center' }}
                  >
                    {dayLabel(day, true)}
                  </View>
                ))}
              </Animated.View>
            </Animated.View>
          )}
        </View>
      </View>
      <CalendarGrid
        span={span}
        onZoom={zoom}
        selectionStyle={slide}
        days={days}
        groups={groups}
        bufferMinutes={bufferMinutes}
        now={now}
        scrollState={scrollState}
        onSlot={(slot) => {
          setFocus(slot.eventDate);
          setComposer({ slot });
        }}
        onOpen={openItem}
        onMove={(item, slot) => {
          if (slot.eventDate < days[0].id) onSelect(addDays(first, -1));
          if (slot.eventDate > days[span - 1].id) onSelect(addDays(first, 1));
          setFocus(slot.eventDate);
          onMove(item, slot);
        }}
        onResize={onResize}
      />
      <MotionModal
        transparent
        statusBarTranslucent
        visible={picking}
        onRequestClose={() => setPicking(false)}
      >
        <ScheduleDatePicker
          mode="jump"
          value={toLocalDateId(selected)}
          minimum={toLocalDateId(addDays(now, -366))}
          maximum={toLocalDateId(addDays(now, 366))}
          slots={[]}
          original=""
          onCancel={() => setPicking(false)}
          onSelect={(id) => {
            setPicking(false);
            jumpTo(localDay(id));
          }}
        />
      </MotionModal>
      {composer && (
        <CalendarComposer
          {...composer}
          onClose={() => setComposer(null)}
          onCreate={onCreate}
          onSave={(note) => {
            onSaveNote(note);
            setComposer(null);
          }}
          onDelete={(id) => {
            onDeleteNote(id);
            setComposer(null);
          }}
        />
      )}
    </View>
  );
}
