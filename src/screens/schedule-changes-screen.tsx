import {
  type ComponentRef,
  type Ref,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Keyboard, ScrollView, Text, View } from 'react-native';
import { ScheduleDatePicker } from '../components/schedule-date-picker';
import { KeypadDismissArea, KeypadHost } from '../components/keypad';
import { showMessage } from '../components/message-modal';
import { MotionModal } from '../components/motion/motion-modal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '../components/back-button';
import { MotionPressable as Button } from '../components/motion/motion-pressable';
import { APP_TEXT as T } from '../constants/typography';
import type { MeetingTemplate } from '../types/template';
import { localDay } from '../utils/calendar';
import { addDays, formatResolvedDate, toLocalDateId } from '../utils/date';
import { ScheduleTimeFields } from '../components/schedule-time-fields';
import { formatMinutes, parseTime } from '../utils/time';
import {
  applyScheduleChange,
  scheduleSlots,
  selectSlots,
  type ScheduleAction,
  type ChangeScope,
} from '../utils/schedule-changes';
import { t } from '../i18n/translate';
import { getWeekdayShort, TEMPLATE_WEEKDAYS } from '../utils/templates';

function weekday(id: string) {
  return getWeekdayShort(TEMPLATE_WEEKDAYS[(localDay(id).getDay() + 6) % 7]);
}
function label(id: string) {
  const day = localDay(id);
  return (
    weekday(id) +
    ', ' +
    formatResolvedDate(day) +
    ' ' +
    day.getFullYear()
  );
}

function Options({
  labels,
  index,
  choose,
}: {
  labels: string[];
  index: number;
  choose: (i: number) => void;
}) {
  return (
    <View className="flex-row gap-1 rounded-[22px] bg-nav p-1">
      {labels.map((name, i) => (
        <Button
          key={name}
          accessibilityRole="button"
          accessibilityState={{ selected: i === index }}
          onPress={() => choose(i)}
          className={
            'min-h-[44px] flex-1 items-center justify-center rounded-[18px] px-1 ' +
            (i === index ? 'bg-action' : 'bg-transparent')
          }
        >
          <Text
            className={
              T.mediumStrong +
              ' text-center ' +
              (i === index ? 'text-on-action' : 'text-ink')
            }
          >
            {name}
          </Text>
        </Button>
      ))}
    </View>
  );
}

const actions: ScheduleAction[] = ['time', 'skip', 'reset'];
const scopes: ChangeScope[] = ['once', 'count', 'until'];

export type ExceptionEditor = { apply: () => MeetingTemplate | null };
export function ScheduleChangesScreen({
  template,
  original,
  onBack,
  onEdit,
  onSave,
  bufferMinutes,
}: {
  bufferMinutes: number;
  template: MeetingTemplate;
  original?: string;
  onBack: () => void;
  onEdit: () => void;
  onSave: (template: MeetingTemplate) => void;
}) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollOffset = useRef(0);
  return (
    <KeypadHost
      className="bg-paper"
      onReveal={(distance) =>
        scroll.current?.scrollTo({ y: scrollOffset.current + distance })
      }
    >
      <ScrollView
        ref={scroll}
        onScroll={(e) => {
          scrollOffset.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: Math.max(30, insets.top + 14),
          paddingBottom: insets.bottom + 24,
        }}
      >
        <KeypadDismissArea className="w-full max-w-[596px] self-center gap-4 px-[18px]">
          <View className="flex-row items-center gap-3">
            <Text numberOfLines={1} className={T.large + ' flex-1 text-ink'}>
              {template.name}
            </Text>
            <BackButton onPress={onBack} />
          </View>
          <Button
            className="min-h-[44px] flex-row items-center justify-between border-b border-divider pb-2"
            onPress={onEdit}
          >
            <Text className={T.medium + ' text-muted'}>
              {t('Обычно в {time}', { time: template.arrivalTime ?? '' })}
            </Text>
            <Text className={T.mediumStrong + ' text-ink'}>
              {t('Изменить весь шаблон ›')}
            </Text>
          </Button>
          <ScheduleChangesForm
            template={template}
            original={original}
            bufferMinutes={bufferMinutes}
            onSave={onSave}
            onChoose={() => scroll.current?.scrollTo({ y: 0 })}
          />
        </KeypadDismissArea>
      </ScrollView>
    </KeypadHost>
  );
}

export function ScheduleChangesForm({
  template,
  original,
  onSave,
  onChoose,
  editor,
  bufferMinutes,
}: {
  bufferMinutes: number;
  template: MeetingTemplate;
  original?: string;
  onSave?: (next: MeetingTemplate) => void;
  onChoose?: () => void;
  editor?: Ref<ExceptionEditor>;
}) {
  const [now] = useState(() => new Date());
  const horizon = useMemo(() => {
    const end = addDays(now, 366);
    const target =
      original && (template.calendarMoves?.[original]?.eventDate ?? original);
    return target && target > toLocalDateId(end) ? localDay(target) : end;
  }, [template, original, now]);
  const slots = useMemo(
    () => scheduleSlots(template, now, now, horizon),
    [template, now, horizon],
  );
  const [key, setKey] = useState(
    original ?? slots.find((s) => !s.skipped)?.key ?? slots[0]?.key,
  );
  const slot = slots.find((s) => s.key === key);
  const [time, setTime] = useState(slot?.time ?? template.arrivalTime!);
  const [travel, setTravel] = useState(
    String(slot?.travelMinutes ?? template.travelMinutes),
  );
  const [prep, setPrep] = useState(
    String(slot?.preparationMinutes ?? template.preparationMinutes),
  );
  const travelMinutes = Number(travel);
  const preparationMinutes = Number(prep);
  const minutes = parseTime(time);
  const timingValid =
    minutes !== null &&
    [travelMinutes, preparationMinutes].every(
      (n) => Number.isInteger(n) && n >= 1 && n <= 720,
    );
  const [action, setAction] = useState<ScheduleAction>(
    slot?.skipped ? 'reset' : 'time',
  );
  const [scope, setScope] = useState<ChangeScope>('once');
  const [count, setCount] = useState(2);
  const [same, setSame] = useState(false);
  const [until, setUntil] = useState(slot?.date ?? toLocalDateId(now));
  const [picker, setPicker] = useState<'start' | 'end'>('start');
  const [visible, setVisible] = useState(false);
  function openPicker(mode: 'start' | 'end') {
    Keyboard.dismiss();
    setPicker(mode);
    setVisible(true);
  }
  const [expanded, setExpanded] = useState(false);
  const [showAllChanges, setShowAllChanges] = useState(false);
  const changes = slots.filter((s) => s.moved || s.skipped);
  const multiple = template.recurrence.weekdays.length > 1;
  const selected = selectSlots(
    slots,
    key,
    scope,
    count,
    until,
    same && multiple,
    action,
  );
  const canReset = slot?.moved || slot?.skipped;
  const affected = selected.filter((s) =>
    action === 'skip'
      ? !s.skipped
      : action === 'reset'
        ? s.moved || s.skipped
        : timingValid &&
          (s.time !== time ||
            s.skipped ||
            s.travelMinutes !== travelMinutes ||
            s.preparationMinutes !== preparationMinutes),
  );
  const warning =
    scope === 'count' && count !== selected.length
      ? t('Недостаточно встреч в ближайшие 12 месяцев.')
      : action === 'skip' && slot?.skipped
        ? t('Эта встреча уже пропущена.')
        : null;
  const valid = !warning && affected.length > 0;
  function summary(s: (typeof slots)[number]) {
    if (action === 'skip') return t('Пропуск');
    const reset = action === 'reset';
    const target = reset ? template.arrivalTime! : time;
    if (reset && s.key !== s.date) return '→ ' + label(s.key) + ' · ' + target;
    if (s.skipped) return t('Возврат · {time}', { time: target });
    if (s.time !== target) return s.time + ' → ' + target;
    const travel = reset ? template.travelMinutes : travelMinutes;
    const prep = reset ? template.preparationMinutes : preparationMinutes;
    return (
      [
        s.travelMinutes !== travel
          ? t('Дорога {from} → {to} мин', { from: s.travelMinutes, to: travel })
          : '',
        s.preparationMinutes !== prep
          ? t('Сборы {from} → {to} мин', { from: s.preparationMinutes, to: prep })
          : '',
      ]
        .filter(Boolean)
        .join(' · ') || t('По шаблону')
    );
  }
  function choose(next: (typeof slots)[number]) {
    onChoose?.();
    setTravel(String(next.travelMinutes));
    setPrep(String(next.preparationMinutes));
    setKey(next.key);
    setTime(next.time);
    setUntil(next.date);
    setScope('once');
    setAction(next.skipped ? 'reset' : 'time');
    setSame(false);
    setExpanded(false);
  }
  useImperativeHandle(editor, () => ({ apply }));
  function apply(): MeetingTemplate | null {
    const current = new Date();
    if (!valid || !slot) {
      if (!slot || (action === 'time' && timingValid && !warning))
        return template;
      showMessage(
        t('Проверьте исключение'),
        t('Проверьте время, количество встреч и длительность дороги и сборов.'),
      );
      return null;
    }
    const first = localDay(slot.date);
    if (first.setMinutes(parseTime(slot.time)!) <= current.getTime()) {
      showMessage(t('Встреча уже началась'), t('Откройте расписание заново.'));
      return null;
    }
    try {
      return applyScheduleChange(template, affected, action, time, current, {
        travelMinutes,
        preparationMinutes,
      });
    } catch (error) {
      showMessage(t('Проверьте время'), String((error as Error).message));
      return null;
    }
  }
  const field =
    'min-h-[54px] justify-center rounded-[20px] border-2 border-outline bg-canvas px-4';
  const heading = T.mediumStrong + ' ml-4 text-ink';
  return (
    <View className="gap-4">
      {slot ? (
        <>
          <View className="gap-2">
            <Text className={heading}>{t('С КАКОЙ ВСТРЕЧИ')}</Text>
            <Button className={field} onPress={() => openPicker('start')}>
              <Text className={T.mediumStrong + ' text-ink'}>
                {label(slot.date)} · {slot.time}
                {slot.skipped ? ' · ' + t('пропуск') : ''} ›
              </Text>
            </Button>
          </View>
          <Options
            labels={
              canReset
                ? [t('Другое время'), t('Пропустить'), t('Вернуть')]
                : [t('Другое время'), t('Пропустить')]
            }
            index={actions.indexOf(action)}
            choose={(i) => setAction(actions[i])}
          />
          {action === 'time' && (
            <ScheduleTimeFields
              {...{ time, travel, prep, setTime, setTravel, setPrep }}
            />
          )}
          <View className="gap-2">
            <Text className={heading}>{t('НА КАКОЙ СРОК')}</Text>
            <Options
              labels={[t('Один раз'), t('Несколько раз'), t('До даты')]}
              index={scopes.indexOf(scope)}
              choose={(i) => setScope(scopes[i])}
            />
          </View>
          {scope !== 'once' && multiple && (
            <Options
              labels={[
                t('Все дни шаблона'),
                t('Только {day}', { day: weekday(slot.date) }),
              ]}
              index={same ? 1 : 0}
              choose={(i) => setSame(i === 1)}
            />
          )}
          {scope === 'count' && (
            <View className={field + ' flex-row items-center justify-between'}>
              <Button
                accessibilityLabel={t('Уменьшить количество')}
                className="h-11 w-11 items-center justify-center"
                onPress={() => setCount(Math.max(2, count - 1))}
              >
                <Text className={T.large + ' text-ink'}>−</Text>
              </Button>
              <Text className={T.mediumStrong + ' text-ink'}>
                {t('Встреч: {count}', { count })}
              </Text>
              <Button
                accessibilityLabel={t('Увеличить количество')}
                className="h-11 w-11 items-center justify-center"
                onPress={() =>
                  setCount(Math.max(2, Math.min(slots.length, count + 1)))
                }
              >
                <Text className={T.large + ' text-ink'}>+</Text>
              </Button>
            </View>
          )}
          {scope === 'until' && (
            <Button className={field} onPress={() => openPicker('end')}>
              <Text className={T.mediumStrong + ' text-ink'}>
                {t('По {date} включительно ›', { date: label(until) })}
              </Text>
            </Button>
          )}
          <View className="gap-2 rounded-[20px] bg-nav p-4">
            {affected.length > 1 && (
              <Text className={T.mediumStrong + ' text-ink'}>
                {t('Изменения · {count}', { count: affected.length })}
              </Text>
            )}
            {action === 'time' && (
              <Text className={T.medium + ' text-muted'}>
                {timingValid && minutes !== null
                  ? t('Сборы {prep} · Выход {exit}', {
                      prep: formatMinutes(
                        minutes - travelMinutes - preparationMinutes - bufferMinutes,
                      ),
                      exit: formatMinutes(minutes - travelMinutes - bufferMinutes),
                    })
                  : t('Введите время ЧЧ:ММ и от 1 до 720 минут в каждом поле.')}
              </Text>
            )}
            {affected.slice(0, expanded ? undefined : 3).map((s) => (
              <Text key={s.key} className={T.medium + ' text-ink'}>
                {label(s.date)} · {summary(s)}
              </Text>
            ))}
            {affected.length > 3 && (
              <Button onPress={() => setExpanded(!expanded)}>
                <Text className={T.mediumStrong + ' py-2 text-ink'}>
                  {expanded ? t('Свернуть') : t('Все даты')}
                </Text>
              </Button>
            )}
            {warning && (
              <Text className={T.medium + ' text-muted'}>{warning}</Text>
            )}
          </View>
          {onSave && (
            <Button
              disabled={!valid}
              onPress={() => {
                const next = apply();
                if (next) onSave(next);
              }}
              className="h-14 items-center justify-center rounded-[20px] bg-action disabled:opacity-40"
            >
              <Text className={T.mediumStrong + ' text-on-action'}>
                {action === 'skip'
                  ? t('Пропустить')
                  : action === 'reset'
                    ? t('Вернуть по шаблону')
                    : t('Сохранить')}
              </Text>
            </Button>
          )}
          <MotionModal
            transparent
            statusBarTranslucent
            visible={visible}
            onRequestClose={() => setVisible(false)}
          >
            <ScheduleDatePicker
              mode={picker}
              value={picker === 'end' ? until : slot.date}
              minimum={picker === 'end' ? slot.date : toLocalDateId(now)}
              maximum={toLocalDateId(horizon)}
              slots={slots}
              original={slot.key}
              onCancel={() => setVisible(false)}
              onSelect={(id, chosen) => {
                setVisible(false);
                if (picker === 'end') setUntil(id);
                else if (chosen) choose(chosen);
              }}
            />
          </MotionModal>
        </>
      ) : (
        <Text className={T.medium + ' text-muted'}>
          {t('Нет доступных встреч на ближайший год.')}
        </Text>
      )}
      {!!changes.length && (
        <View className="gap-1">
          <Text className={heading}>{t('ИСКЛЮЧЕНИЯ · {count}', { count: changes.length })}</Text>
          {changes.slice(0, showAllChanges ? undefined : 3).map((s) => (
            <Button
              key={s.key}
              className="min-h-[46px] justify-center border-b border-divider"
              onPress={() => choose(s)}
            >
              <Text className={T.mediumStrong + ' text-ink'}>
                {label(s.date)} · {s.skipped ? t('Пропуск') : s.time} ›
              </Text>
            </Button>
          ))}
          {changes.length > 3 && (
            <Button
              className="min-h-[44px] justify-center"
              onPress={() => setShowAllChanges(!showAllChanges)}
            >
              <Text className={T.mediumStrong + ' text-ink'}>
                {showAllChanges ? t('Свернуть') : t('Все исключения')}
              </Text>
            </Button>
          )}
        </View>
      )}
    </View>
  );
}
