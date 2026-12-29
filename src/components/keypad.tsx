import {
  type ComponentRef,
  createContext,
  type PropsWithChildren,
  type Ref,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as Haptics from 'expo-haptics';
import {
  BackHandler,
  Keyboard,
  Text,
  View,
  type ViewProps,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { APP_TEXT } from '../constants/typography';
import { t } from '../i18n/translate';
import { cn } from '../utils/cn';
import { pressKey, type KeypadKey } from '../utils/keypad';
import { MotionPressable } from './motion/motion-pressable';
import { useAppReducedMotion } from './motion/motion-provider';
import { MotionView } from './motion/motion-view';
import { useTheme } from './theme-provider';

type NumberFieldProps = {
  id: string;
  /** Field opened by the "Next" key; without it the key says "Done". */
  next?: string;
  value: string;
  onChangeText: (value: string) => void;
  maxLength: number;
  placeholder: string;
  suffix?: string;
  accessibilityLabel: string;
  className?: string;
  borderColor?: string;
};
type RegisteredField = {
  props: NumberFieldProps;
  node: RefObject<ComponentRef<typeof View> | null>;
};
type Active = { id: string; fresh: boolean };

type KeypadContextValue = {
  active: Active | null;
  open: (id: string) => void;
  close: () => void;
  register: (id: string, field: RegisteredField) => () => void;
};
const KeypadContext = createContext<KeypadContextValue | null>(null);

export type KeypadHandle = {
  open: (id: string) => void;
  /** Returns false when the keypad was already closed. */
  close: () => boolean;
};

type KeypadHostProps = PropsWithChildren<{
  ref?: Ref<KeypadHandle>;
  className?: string;
  /** Called with the distance by which the keypad covers the active field. */
  onReveal?: (distance: number) => void;
}>;

/** Shows the app's own number keypad under `children` instead of the system one. */
export function KeypadHost({
  ref,
  className,
  onReveal,
  children,
}: KeypadHostProps) {
  const [active, setActive] = useState<Active | null>(null);
  const fields = useRef(new Map<string, RegisteredField>());
  const area = useRef<ComponentRef<typeof View>>(null);
  const activeId = active?.id ?? null;
  const reveal = useRef(onReveal);
  reveal.current = onReveal;

  const open = useCallback((id: string) => {
    if (!fields.current.has(id)) return;
    Keyboard.dismiss();
    setActive({ id, fresh: true });
  }, []);
  const register = useCallback((id: string, field: RegisteredField) => {
    fields.current.set(id, field);
    return () => {
      if (fields.current.get(id) === field) fields.current.delete(id);
      setActive((current) => (current?.id === id ? null : current));
    };
  }, []);
  const close = useCallback(() => setActive(null), []);
  const context = useMemo(
    () => ({ active, open, close, register }),
    [active, open, close, register],
  );

  useImperativeHandle(
    ref,
    () => ({
      open,
      close: () => {
        setActive(null);
        return activeId !== null;
      },
    }),
    [activeId, open],
  );

  useEffect(() => {
    if (!activeId) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setActive(null);
      return true;
    });
    // A text field took over: only one keyboard at a time.
    const keyboard = Keyboard.addListener('keyboardDidShow', () =>
      setActive(null),
    );
    const timer = setTimeout(() => {
      const field = fields.current.get(activeId)?.node.current;
      field?.measureInWindow((_x, y, _width, height) => {
        area.current?.measureInWindow((_ax, areaY, _aw, areaHeight) => {
          const covered = y + height + 24 - (areaY + areaHeight);
          if (covered > 0) reveal.current?.(covered);
        });
      });
    }, 60);
    return () => {
      back.remove();
      keyboard.remove();
      clearTimeout(timer);
    };
  }, [activeId]);

  const next = activeId ? fields.current.get(activeId)?.props.next : undefined;
  const press = (key: KeypadKey) => {
    const field = activeId ? fields.current.get(activeId)?.props : undefined;
    if (!active || !field) return;
    void Haptics.selectionAsync().catch(() => {});
    const value = pressKey(field.value, key, field.maxLength, active.fresh);
    if (value !== field.value) field.onChangeText(value);
    if (active.fresh) setActive({ id: active.id, fresh: false });
  };

  return (
    <KeypadContext.Provider value={context}>
      <View className={cn('flex-1', className)}>
        <View
          ref={area}
          className="flex-1"
          collapsable={false}
        >
          {children}
        </View>
        {active ? (
          <Keypad
            actionLabel={next ? t('Далее') : t('Готово')}
            onAction={() => (next ? open(next) : setActive(null))}
            onKey={press}
          />
        ) : null}
      </View>
    </KeypadContext.Provider>
  );
}

/**
 * Content of a scrollable form: a tap that no control claimed closes the
 * keypad. It must be inside the ScrollView: a responder around a ScrollView
 * blocks scrolling on Android.
 */
export function KeypadDismissArea(props: ViewProps & { className?: string }) {
  const keypad = useContext(KeypadContext);
  return (
    <View
      {...props}
      onResponderRelease={() => keypad?.close()}
      onStartShouldSetResponder={() => Boolean(keypad?.active)}
    />
  );
}

const DIGIT_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;
const KEY = 'h-[52px] flex-1 items-center justify-center rounded-[18px]';

function Keypad({
  actionLabel,
  onAction,
  onKey,
}: {
  actionLabel: string;
  onAction: () => void;
  onKey: (key: KeypadKey) => void;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const digit = (key: KeypadKey) => (
    <MotionPressable
      accessibilityLabel={key}
      accessibilityRole="button"
      className={cn(KEY, 'bg-canvas')}
      key={key}
      onPress={() => onKey(key)}
    >
      <Text
        className={cn(APP_TEXT.large, 'tabular-nums text-ink')}
        style={{ includeFontPadding: false }}
      >
        {key}
      </Text>
    </MotionPressable>
  );

  return (
    <MotionView
      className="rounded-t-[24px] bg-sheet px-[18px] pt-3"
      style={{ paddingBottom: Math.max(insets.bottom, 6) + 8 }}
    >
      <View className="w-full max-w-[560px] gap-2 self-center">
        {DIGIT_ROWS.map((row) => (
          <View className="flex-row gap-2" key={row[0]}>
            {row.map(digit)}
          </View>
        ))}
        <View className="flex-row gap-2">
          <MotionPressable
            accessibilityLabel={t('Стереть')}
            accessibilityRole="button"
            className={KEY}
            onLongPress={() => onKey('clear')}
            onPress={() => onKey('backspace')}
          >
            <Svg fill="none" height={24} viewBox="0 0 24 24" width={24}>
              <Path
                d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7 6-7ZM12 9.5l5 5M17 9.5l-5 5"
                stroke={colors.ink}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
              />
            </Svg>
          </MotionPressable>
          {digit('0')}
          <MotionPressable
            accessibilityLabel={actionLabel}
            accessibilityRole="button"
            className={cn(KEY, 'bg-action px-2')}
            onPress={onAction}
          >
            <Text
              adjustsFontSizeToFit
              className={cn(APP_TEXT.mediumStrong, 'text-on-action')}
              numberOfLines={1}
            >
              {actionLabel}
            </Text>
          </MotionPressable>
        </View>
      </View>
    </MotionView>
  );
}

function Caret() {
  const { colors } = useTheme();
  const reducedMotion = useAppReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!reducedMotion) {
      opacity.value = withRepeat(
        withSequence(
          withDelay(500, withTiming(0, { duration: 80 })),
          withDelay(400, withTiming(1, { duration: 80 })),
        ),
        -1,
      );
    }
    return () => cancelAnimation(opacity);
  }, [opacity, reducedMotion]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[
        { width: 2, height: 22, borderRadius: 1, backgroundColor: colors.wine },
        style,
      ]}
    />
  );
}

/** Numeric input that is edited only with the keypad of the nearest KeypadHost. */
export function NumberField(props: NumberFieldProps) {
  const keypad = useContext(KeypadContext);
  if (!keypad) throw new Error('NumberField must be used within KeypadHost');
  const { colors } = useTheme();
  const { id, value, placeholder, suffix, className, borderColor } = props;
  const node = useRef<ComponentRef<typeof View>>(null);
  const field = useRef<RegisteredField>({ props, node });
  field.current.props = props;
  const { active, open, register } = keypad;
  useEffect(() => register(id, field.current), [id, register]);
  const isActive = active?.id === id;
  const willReplace = isActive && active.fresh && value.length > 0;

  return (
    <View collapsable={false} ref={node}>
      <MotionPressable
        accessibilityLabel={props.accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ expanded: isActive }}
        accessibilityValue={{ text: value }}
        className={cn('flex-row items-center', className)}
        onPress={() => open(id)}
        style={borderColor ? { borderColor } : undefined}
      >
        <Text
          className={cn(
            APP_TEXT.large,
            'tabular-nums',
            value ? 'text-ink' : 'text-placeholder',
          )}
          numberOfLines={1}
          style={{
            includeFontPadding: false,
            // While editing, an empty field shows only the caret.
            display: isActive && !value ? 'none' : 'flex',
            // The next digit replaces the highlighted value.
            backgroundColor: willReplace ? colors.wine + '40' : 'transparent',
          }}
        >
          {value || placeholder}
        </Text>
        {isActive ? <Caret /> : null}
        {suffix ? (
          <Text className={cn(APP_TEXT.small, 'ml-auto text-muted')}>
            {suffix}
          </Text>
        ) : null}
      </MotionPressable>
    </View>
  );
}
