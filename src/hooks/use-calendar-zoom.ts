import { useRef, useState, type ComponentRef, type RefObject } from 'react';
import type { GestureResponderEvent, View } from 'react-native';
import { GUTTER, zoomTime, type CalendarScroll } from '../utils/calendar-grid';
import { zoomWindow, type CalendarSpan } from '../utils/calendar';

function pinchDistance(event: GestureResponderEvent) {
  const [a, b] = event.nativeEvent.touches;
  if (!a || !b) return 0;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

export function useCalendarZoom(
  first: Date,
  span: CalendarSpan,
  onChange: (date: Date, span: CalendarSpan) => void,
  viewport: RefObject<ComponentRef<typeof View> | null>,
  scrollState: RefObject<CalendarScroll>,
) {
  const [hourHeight, setHourHeight] = useState(
    () => scrollState.current.hourHeight,
  );
  const [pinching, setPinching] = useState(false);
  const gesture = useRef<{
    first: Date;
    span: CalendarSpan;
    distance: number;
    anchorX: number;
    anchorY: number;
    viewportHeight: number;
    scroll: CalendarScroll;
    lastSpan: CalendarSpan;
  } | null>(null);

  function end() {
    gesture.current = null;
    setPinching(false);
  }

  const capture = (event: GestureResponderEvent) =>
    event.nativeEvent.touches.length === 2;
  return {
    pinching,
    hourHeight,
    handlers: {
      onStartShouldSetResponderCapture: capture,
      onMoveShouldSetResponderCapture: capture,
      onResponderGrant(event: GestureResponderEvent) {
        const [a, b] = event.nativeEvent.touches;
        if (!a || !b) return;
        const midX = (a.pageX + b.pageX) / 2;
        const midY = (a.pageY + b.pageY) / 2;
        const start = {
          first,
          span,
          lastSpan: span,
          distance: Math.max(12, pinchDistance(event)),
          anchorX: 0,
          anchorY: 0,
          viewportHeight: 0,
          scroll: { ...scrollState.current },
        };
        gesture.current = start;
        viewport.current?.measureInWindow((x, y, width, height) => {
          if (gesture.current !== start || width <= GUTTER) return;
          start.anchorX = (midX - x - GUTTER) / (width - GUTTER);
          start.anchorY = Math.max(0, Math.min(height, midY - y));
          start.viewportHeight = height;
        });
        setPinching(true);
      },
      onResponderMove(event: GestureResponderEvent) {
        const start = gesture.current;
        const distance = pinchDistance(event);
        if (!start?.viewportHeight || !distance) return;
        const scale = distance / start.distance;
        const time = zoomTime(
          start.scroll,
          scale,
          start.anchorY,
          start.viewportHeight,
        );
        if (time.hourHeight !== scrollState.current.hourHeight) {
          scrollState.current = time;
          setHourHeight(time.hourHeight);
        }
        // A small dead band avoids flickering at column boundaries.
        if (Math.abs(start.span / scale - start.lastSpan) < 0.58) return;
        const next = zoomWindow(start.first, start.span, scale, start.anchorX);
        if (next.span === start.lastSpan) return;
        start.lastSpan = next.span;
        onChange(next.first, next.span);
      },
      onResponderTerminationRequest: () => false,
      // A zoom may unmount the column that received the original touch.
      onTouchCancel: end,
      onTouchEnd(event: GestureResponderEvent) {
        if (gesture.current && !event.nativeEvent.touches.length) end();
      },
      onResponderRelease: end,
      onResponderTerminate: end,
    },
  };
}
