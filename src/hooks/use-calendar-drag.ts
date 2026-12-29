import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from 'react';
import {
  type GestureResponderEvent,
  type ScrollView,
  type View,
} from 'react-native';
import { showMessage } from '../components/message-modal';
import * as Haptics from 'expo-haptics';
import type { CalendarItem, CalendarSlot } from '../utils/calendar';
import { GUTTER, maxScroll, type CalendarScroll } from '../utils/calendar-grid';
import { moveError, moveTarget } from '../utils/calendar-move';
import { t } from '../i18n/translate';

type Point = { pageX: number; pageY: number };
type Bounds = { x: number; y: number; width: number; height: number };
type Drag = {
  item: CalendarItem;
  accent: string;
  column: number;
  start: Point;
  point: Point;
  bounds: Bounds;
  offset: number;
  active: boolean;
  moved: boolean;
};
type Preview = {
  item: CalendarItem;
  accent: string;
  slot: CalendarSlot;
  column: number;
  error: string | null;
};

export function useCalendarDrag(
  span: number,
  scroll: RefObject<ComponentRef<typeof ScrollView> | null>,
  scrollState: RefObject<CalendarScroll>,
  onMove: (item: CalendarItem, slot: CalendarSlot) => void,
  onOpen: (item: CalendarItem) => void,
) {
  const viewport = useRef<ComponentRef<typeof View>>(null);
  const drag = useRef<Drag | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  function cancel() {
    if (timer.current) clearTimeout(timer.current);
    drag.current = null;
    setPreview(null);
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      drag.current = null;
    },
    [],
  );

  function target(d: Drag) {
    const { item, accent, bounds, point } = d;
    const width = (bounds.width - GUTTER) / span;
    const x = point.pageX - bounds.x - GUTTER;
    // Beyond the first/last column the drop lands one day outside the window.
    const column =
      x > bounds.width - GUTTER - 6 && point.pageX - d.start.pageX > 10
        ? span
        : Math.max(-1, Math.min(span, Math.floor(x / width)));
    const dy =
      point.pageY - d.start.pageY + scrollState.current.offset - d.offset;
    const slot = moveTarget(
      item,
      column - d.column,
      dy,
      scrollState.current.hourHeight,
    );
    return {
      item,
      accent,
      slot,
      column,
      error: moveError(item, slot, new Date()),
    };
  }

  function show(d: Drag) {
    const next = target(d);
    setPreview((prev) =>
      prev &&
      prev.column === next.column &&
      prev.slot.arrivalTime === next.slot.arrivalTime &&
      prev.error === next.error
        ? prev
        : next,
    );
  }

  const active = !!preview;
  useEffect(() => {
    if (!active) return;
    const interval = setInterval(() => {
      const d = drag.current;
      if (!d?.active || !d.moved) return;
      const y = d.point.pageY - d.bounds.y;
      const step = y < 38 ? -7 : y > d.bounds.height - 38 ? 7 : 0;
      if (!step) return;
      const next = Math.max(
        0,
        Math.min(
          maxScroll(scrollState.current.hourHeight, d.bounds.height),
          scrollState.current.offset + step,
        ),
      );
      if (next === scrollState.current.offset) return;
      scrollState.current.offset = next;
      scroll.current?.scrollTo({ y: next, animated: false });
      show(d);
    }, 32);
    return () => clearInterval(interval);
  }, [active, scroll, scrollState, span]);

  function handlers(item: CalendarItem, column: number, accent: string) {
    return {
      onStartShouldSetResponder: (event: GestureResponderEvent) =>
        event.nativeEvent.touches.length === 1,
      onResponderGrant(event: GestureResponderEvent) {
        const { pageX, pageY } = event.nativeEvent;
        const start = { pageX, pageY };
        const d: Drag = {
          item,
          column,
          accent,
          start,
          point: start,
          offset: scrollState.current.offset,
          active: false,
          moved: false,
          bounds: { x: 0, y: 0, width: 0, height: 0 },
        };
        drag.current = d;
        viewport.current?.measureInWindow((x, y, width, height) => {
          d.bounds = { x, y, width, height };
        });
        timer.current = setTimeout(() => {
          if (drag.current !== d || d.bounds.width <= GUTTER) return;
          d.active = true;
          show(d);
          void Haptics.selectionAsync().catch(() => {});
        }, 380);
      },
      onResponderTerminationRequest: (event: GestureResponderEvent) =>
        !drag.current?.active || event.nativeEvent.touches.length > 1,
      onResponderTerminate: cancel,
      onResponderMove(event: GestureResponderEvent) {
        const d = drag.current;
        if (!d) return;
        if (event.nativeEvent.touches.length !== 1) return cancel();
        const { pageX, pageY } = event.nativeEvent;
        if (Math.hypot(pageX - d.start.pageX, pageY - d.start.pageY) > 7)
          d.moved = true;
        if (!d.active && d.moved) return cancel();
        if (d.active && d.moved) {
          d.point = { pageX, pageY };
          show(d);
        }
      },
      onResponderRelease(event: GestureResponderEvent) {
        const d = drag.current;
        cancel();
        if (!d) return;
        if (!d.active) {
          if (
            Math.hypot(
              event.nativeEvent.pageX - d.start.pageX,
              event.nativeEvent.pageY - d.start.pageY,
            ) <= 7
          )
            onOpen(item);
          return;
        }
        if (!d.moved) return;
        const { pageX, pageY } = event.nativeEvent;
        d.point = { pageX, pageY };
        const { slot, error } = target(d);
        if (
          slot.eventDate === item.eventDate &&
          slot.arrivalTime === item.arrivalTime
        )
          return;
        if (error) return showMessage(t('Запись не перенесена'), error);
        onMove(item, slot);
      },
    };
  }
  return { viewport, preview, handlers };
}

export type CalendarDragHandlers = ReturnType<
  ReturnType<typeof useCalendarDrag>['handlers']
>;
