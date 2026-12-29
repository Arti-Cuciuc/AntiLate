import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { APP_TEXT } from '../constants/typography';
import type { DisplayEvent } from '../types/display-event';
import { cn } from '../utils/cn';
import { formatEventDateLabel, toLocalDateId } from '../utils/date';
import { routeStatus } from '../utils/route';
import { MotionPressable } from './motion/motion-pressable';
import { t } from '../i18n/translate';

// Early enough to leave ahead of time, late enough not to clutter distant plans.
const LEAVE_BUTTON_LEAD = 60 * 60_000;

function clock(time: number) {
  return new Date(time).toTimeString().slice(0, 5);
}

type CountdownCardProps = {
  event: DisplayEvent;
  leftAt?: number;
  onDepartedChange: (event: DisplayEvent, left: boolean) => void;
};

export function CountdownCard({ event, leftAt, onDepartedChange }: CountdownCardProps) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  const { stage, prep, exit, arrival, label, color } = routeStatus(event, now, leftAt);
  const departed = leftAt !== undefined;
  const date = formatEventDateLabel(event.eventDate, new Date(now));
  const steps = [clock(prep), clock(exit), clock(arrival)];
  const names = [t('Сборы'), t('Выход'), t('На месте')];
  const midnight = toLocalDateId(new Date(prep)) !== event.eventDate;

  return (
    <View className="mt-[26px] min-h-[160px] justify-between rounded-[23px] bg-feature p-[18px]">
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${event.place}, ${date}. ${label}. ${names.map((name, i) => `${name}: ${steps[i]}`).join('. ')}`}
      className="grow justify-between"
    >
      <View className="flex-row items-center gap-2">
        <Text className={cn(APP_TEXT.large, 'flex-1 text-on-feature')} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
          {event.place}
        </Text>
        <View className="max-w-[55%] flex-row items-center gap-1.5">
          <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
          <Text className={cn(APP_TEXT.medium, 'shrink text-right text-on-feature')}>{label}</Text>
        </View>
      </View>
      {event.eventDate !== toLocalDateId(new Date(now)) && (
        <Text className={cn(APP_TEXT.medium, 'text-feature-muted')}>
          {midnight ? t('На месте {date}', { date }) : date}
        </Text>
      )}
      <View className="mt-4 flex-row justify-between">
        <View className="absolute left-[36px] right-[36px] top-2 h-[1px] bg-feature-muted">
          <View style={{ width: stage === 0 ? '0%' : stage === 1 ? '50%' : '100%', height: 2, backgroundColor: '#F19AAF' }} />
        </View>
        {steps.map((time, i) => (
          <View key={names[i]} className="w-[72px] items-center">
            <View className={cn('mb-2 h-4 w-4 rounded-full border-2',
              i === stage ? 'border-[#F19AAF] bg-[#F19AAF]' :
              i < stage ? 'border-on-feature bg-on-feature' : 'border-on-feature bg-feature')} />
            <Text numberOfLines={1} adjustsFontSizeToFit className="font-manrope-extrabold text-[18px] leading-[23px] tabular-nums text-on-feature">{time}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} className={cn(APP_TEXT.medium, 'text-feature-muted')}>{names[i]}</Text>
          </View>
        ))}
      </View>
    </View>
      {(departed || now >= prep - LEAVE_BUTTON_LEAD) && (
        <MotionPressable
          // Both states set every colour: the animated style keeps a removed one.
          accessibilityRole="button"
          accessibilityLabel={departed ? t('Отменить отметку о выходе') : t('Я вышел')}
          className={cn('mt-4 h-11 items-center justify-center rounded-[16px]',
            departed ? 'border border-feature-divider bg-feature' : 'border border-on-feature bg-on-feature')}
          onPress={() => onDepartedChange(event, !departed)}
        >
          <Text className={cn(APP_TEXT.mediumStrong, departed ? 'text-on-feature' : 'text-feature')}>
            {departed ? t('Ещё не вышел') : t('Я вышел')}
          </Text>
        </MotionPressable>
      )}
    </View>
  );
}
