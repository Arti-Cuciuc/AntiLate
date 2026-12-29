import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_TEXT as T } from '../constants/typography';
import { localDay } from '../utils/calendar';
import { addDays, formatResolvedDate, toLocalDateId } from '../utils/date';
import type { ScheduleSlot } from '../utils/schedule-changes';
import { MotionView } from './motion/motion-view';
import { MotionPressable as Button } from './motion/motion-pressable';
import { useTheme } from './theme-provider';
import { formatMonthYear } from '../i18n/dates';
import { t } from '../i18n/translate';
import { getWeekdayShort, TEMPLATE_WEEKDAYS } from '../utils/templates';

type Props = {
  mode: 'start' | 'end' | 'jump';
  value: string;
  minimum: string;
  maximum: string;
  slots: ScheduleSlot[];
  original: string;
  onCancel: () => void;
  onSelect: (date: string, slot?: ScheduleSlot) => void;
};

export function ScheduleDatePicker({
  mode,
  value,
  minimum,
  maximum,
  slots,
  original,
  onCancel,
  onSelect,
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState(value);
  const [key, setKey] = useState(original);
  const [month, setMonth] = useState(() => localDay(value.slice(0, 7) + '-01'));
  const start = mode === 'start';
  const today = toLocalDateId(new Date());
  const options = useMemo(() => {
    const map = new Map<string, ScheduleSlot[]>();
    for (const s of slots) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [slots]);
  const matches = options.get(selected) ?? [];
  const first = addDays(month, -((month.getDay() + 6) % 7));
  const monthId = toLocalDateId(month).slice(0, 7);
  const title = formatMonthYear(month);
  function arrow(step: number) {
    const disabled =
      step < 0
        ? monthId <= minimum.slice(0, 7)
        : monthId >= maximum.slice(0, 7);
    return (
      <Button
        accessibilityRole="button"
        accessibilityLabel={step < 0 ? t('Предыдущий месяц') : t('Следующий месяц')}
        disabled={disabled}
        className="h-11 w-11 items-center justify-center rounded-full bg-canvas disabled:opacity-25"
        onPress={() =>
          setMonth(new Date(month.getFullYear(), month.getMonth() + step, 1))
        }
      >
        <Text className={T.large + ' text-ink'}>{step < 0 ? '‹' : '›'}</Text>
      </Button>
    );
  }
  return (
    <View
      className="flex-1 justify-end bg-overlay px-[18px]"
      style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 18 }}
    >
      <Pressable
        className="absolute inset-0"
        accessibilityLabel={t('Закрыть календарь')}
        onPress={onCancel}
      />
      <MotionView
        accessibilityViewIsModal
        className="w-full max-w-[500px] self-center rounded-[24px] bg-sheet"
        style={{ flexShrink: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ padding: 16 }}
          showsVerticalScrollIndicator={false}
        >
          <Text className={T.mediumStrong + ' mb-3 text-center text-muted'}>
            {start ? t('С какой встречи') : mode === 'jump' ? t('Перейти к дате') : t('До какой даты включительно')}
          </Text>
          <View className="flex-row items-center justify-between">
            {arrow(-1)}
            <Text
              accessibilityLiveRegion="polite"
              className={T.large + ' text-ink'}
            >
              {title[0].toUpperCase() + title.slice(1)}
            </Text>
            {arrow(1)}
          </View>
          <View className="mb-1 mt-4 flex-row">
            {TEMPLATE_WEEKDAYS.map(getWeekdayShort).map((name) => (
              <Text
                key={name}
                className={T.medium + ' flex-1 text-center text-muted'}
              >
                {name}
              </Text>
            ))}
          </View>
          {Array.from({ length: 6 }, (_, week) => (
            <View key={week} className="flex-row">
              {Array.from({ length: 7 }, (_, col) => {
                const date = addDays(first, week * 7 + col);
                const id = toLocalDateId(date);
                if (date.getMonth() !== month.getMonth())
                  return <View key={id} className="flex-1" />;
                const available = options.get(id);
                const disabled =
                  id < minimum || id > maximum || (start && !available);
                const active = selected === id;
                const marked = available?.some((s) => !s.skipped);
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={
                      formatResolvedDate(date) +
                      (marked ? ', ' + t('есть встреча') : '')
                    }
                    accessibilityState={{ disabled, selected: active }}
                    disabled={disabled}
                    className="h-11 flex-1 items-center justify-center active:opacity-60"
                    onPress={() => {
                      setSelected(id);
                      setKey(available?.[0]?.key ?? '');
                    }}
                  >
                    <View
                      className="w-full max-w-[38px] items-center justify-center rounded-full"
                      style={{
                        aspectRatio: 1,
                        opacity: disabled ? 0.32 : 1,
                        backgroundColor: active ? colors.action : 'transparent',
                        borderWidth: id === today && !active ? 1.5 : 0,
                        borderColor: colors.wine,
                      }}
                    >
                      <Text
                        className={T.mediumStrong}
                        style={{ color: active ? colors.onAction : colors.ink }}
                      >
                        {date.getDate()}
                      </Text>
                      {marked && !disabled && (
                        <View
                          className="absolute bottom-[3px] h-1 w-1 rounded-full"
                          style={{
                            backgroundColor: active
                              ? colors.onAction
                              : colors.wine,
                          }}
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          {mode === 'end' && (
            <Text className={T.medium + ' mt-1 text-center text-muted'}>
              {t('Точки отмечают встречи шаблона')}
            </Text>
          )}
          {start && matches.length > 1 && (
            <View className="mt-3 flex-row flex-wrap gap-2">
              {matches.map((s) => (
                <Button
                  key={s.key}
                  onPress={() => setKey(s.key)}
                  className={
                    'rounded-full px-3 py-3 ' +
                    (s.key === key ? 'bg-action' : 'bg-canvas')
                  }
                >
                  <Text
                    className={
                      T.mediumStrong +
                      (s.key === key ? ' text-on-action' : ' text-ink')
                    }
                  >
                    {s.time} · {formatResolvedDate(localDay(s.key))}
                  </Text>
                </Button>
              ))}
            </View>
          )}
          <View className="mt-4 flex-row gap-2">
            <Button
              className="h-[52px] flex-1 items-center justify-center rounded-[18px] bg-canvas"
              onPress={onCancel}
            >
              <Text className={T.mediumStrong + ' text-ink'}>{t('Отмена')}</Text>
            </Button>
            <Button
              className="h-[52px] flex-[1.5] items-center justify-center rounded-[18px] bg-action"
              onPress={() =>
                onSelect(
                  selected,
                  matches.find((s) => s.key === key),
                )
              }
            >
              <Text className={T.mediumStrong + ' text-on-action'}>
                {t(start ? 'Выбрать {date}' : mode === 'jump' ? 'Показать {date}' : 'По {date}', {
                  date: formatResolvedDate(localDay(selected)),
                })}
              </Text>
            </Button>
          </View>
        </ScrollView>
      </MotionView>
    </View>
  );
}
