import { useRef, useState } from 'react';
import { Text, View, type GestureResponderEvent } from 'react-native';

import { APP_TEXT } from '../constants/typography';
import type { CalendarItem } from '../utils/calendar';
import {
  pixels,
  resizeDuration,
  type CalendarBlock,
} from '../utils/calendar-grid';
import { formatMinutes } from '../utils/time';
import type { CalendarDragHandlers } from '../hooks/use-calendar-drag';
import { useTheme } from './theme-provider';

type Props = {
  block: CalendarBlock;
  past: boolean;
  hourHeight: number;
  accent: string;
  compact: boolean;
  moving: boolean;
  moveHandlers: CalendarDragHandlers;
  onOpen: (item: CalendarItem) => void;
  onResize: (item: CalendarItem, duration: number) => void;
  setDragging: (active: boolean) => void;
};

export function TimeBlock({
  block,
  past,
  hourHeight,
  accent,
  compact,
  moving,
  moveHandlers,
  onOpen,
  onResize,
  setDragging,
}: Props) {
  const { colors } = useTheme();
  const { item, start, duration, lane, lanes } = block;
  const origin = useRef<number | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const minutes = preview ?? duration;
  const height = Math.max(17, pixels(minutes, hourHeight) - 3);
  const short = height < 38;
  const narrow = compact || lanes > 1 || short;
  const end =
    start + minutes === 1440 ? '24:00' : formatMinutes(start + minutes);
  const label = item.arrivalTime + ' – ' + end;

  function move(event: GestureResponderEvent) {
    if (origin.current === null) return;
    const dy = event.nativeEvent.pageY - origin.current;
    setPreview(resizeDuration(start, duration, dy, hourHeight));
  }

  function finish(event?: GestureResponderEvent) {
    const initial = origin.current;
    origin.current = null;
    setPreview(null);
    setDragging(false);
    if (!event || initial === null) return;
    const dy = event.nativeEvent.pageY - initial;
    if (Math.abs(dy) < 5) {
      onOpen(item);
      return;
    }
    const next = resizeDuration(start, duration, dy, hourHeight);
    if (next !== duration) onResize(item, next);
  }

  return (
    <View
      style={{
        position: 'absolute',
        opacity: moving ? 0.25 : 1,
        top: Math.min(pixels(start, hourHeight) + 1, 24 * hourHeight - height),
        left: `${(100 * lane) / lanes}%`,
        width: `${100 / lanes}%`,
        height,
        zIndex: preview === null ? 1 : 4,
        paddingHorizontal: 1,
      }}
    >
      <View
        className="flex-1 overflow-hidden rounded-lg bg-canvas"
        style={{ borderLeftColor: accent, borderLeftWidth: 3 }}
      >
        <View
          pointerEvents="none"
          className="absolute inset-0"
          style={{ backgroundColor: accent, opacity: 0.15 }}
        />
        <View
          {...(past ? {} : moveHandlers)}
          accessible
          onAccessibilityTap={past ? undefined : () => onOpen(item)}
          accessibilityRole={past ? 'text' : 'button'}
          accessibilityLabel={
            item.place + ', ' + label + (past ? ', прошло' : '')
          }
          className="flex-1"
          style={{
            paddingHorizontal: narrow ? 2 : 6,
            paddingTop: short ? 0 : 4,
          }}
        >
          <Text
            numberOfLines={height >= 75 ? 2 : 1}
            className={
              (narrow ? APP_TEXT.small : APP_TEXT.mediumStrong) +
              (past ? ' text-muted' : ' text-ink')
            }
          >
            {item.place}
          </Text>
          {height >= 64 && (
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              className={APP_TEXT.small + (past ? ' text-muted' : ' text-ink')}
            >
              {narrow ? item.arrivalTime : label}
            </Text>
          )}
        </View>
        {!past && (
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={'Окончание: ' + item.place}
            accessibilityValue={{ text: end }}
            accessibilityActions={[
              { name: 'increment' },
              { name: 'decrement' },
            ]}
            onAccessibilityAction={({ nativeEvent }) => {
              const step = nativeEvent.actionName === 'increment' ? 15 : -15;
              onResize(
                item,
                resizeDuration(
                  start,
                  duration,
                  pixels(step, hourHeight),
                  hourHeight,
                ),
              );
            }}
            className="absolute inset-x-0 bottom-0 items-center justify-end"
            style={{ height: short ? 9 : 21, paddingBottom: short ? 1 : 4 }}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(event) => {
              origin.current = event.nativeEvent.pageY;
              setPreview(duration);
              setDragging(true);
            }}
            onResponderTerminationRequest={(event) =>
              event.nativeEvent.touches.length > 1
            }
            onResponderMove={move}
            onResponderRelease={finish}
            onResponderTerminate={() => finish()}
          >
            <View
              className="h-[3px] w-1/3 max-w-[26px] rounded-full"
              style={{ backgroundColor: colors.ink, opacity: 0.5 }}
            />
          </View>
        )}
      </View>
      {preview !== null && (
        <View
          pointerEvents="none"
          className="absolute bottom-6 w-10 items-center self-center rounded-lg bg-action py-1"
        >
          <Text className={APP_TEXT.small + ' text-on-action'}>{end}</Text>
        </View>
      )}
    </View>
  );
}
