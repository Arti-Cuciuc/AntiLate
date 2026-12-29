import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '../components/back-button';
import { MotionPressable } from '../components/motion/motion-pressable';
import { APP_TEXT } from '../constants/typography';
import { BUFFER_OPTIONS } from '../utils/buffer';
import { cn } from '../utils/cn';
import { formatMinutes } from '../utils/time';
import { t } from '../i18n/translate';

type Props = {
  value: number;
  onChange: (minutes: number) => void;
  onBack: () => void;
};

// The example from the product idea: arrive 11:30, travel 17, preparation 20.
const EXAMPLE = { arrival: 690, travel: 17, preparation: 20 };

export function BufferScreen({ value, onChange, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const exit = EXAMPLE.arrival - EXAMPLE.travel - value;
  const steps = [
    [t('Сборы'), exit - EXAMPLE.preparation],
    [t('Выход'), exit],
    [t('Встреча'), EXAMPLE.arrival],
  ] as const;

  return (
    <ScrollView
      className="flex-1 bg-paper"
      contentContainerStyle={{
        paddingTop: Math.max(insets.top + 14, 30),
        paddingBottom: Math.max(insets.bottom + 30, 44),
      }}
      showsVerticalScrollIndicator={false}
    >
      <View className="w-full max-w-[596px] self-center px-[18px]">
        <View className="h-[45px] flex-row items-center justify-between">
          <Text className={cn(APP_TEXT.large, 'flex-1 pr-3 text-ink')}>
            {t('Запас времени')}
          </Text>
          <BackButton onPress={onBack} />
        </View>
        <Text className={cn(APP_TEXT.medium, 'mt-6 text-muted')}>
          {t('Сборы и выход начнутся раньше на это время. Время самой встречи не изменится.')}
        </Text>
        <View accessibilityRole="radiogroup" className="mt-4 flex-row gap-2">
          {BUFFER_OPTIONS.map((minutes) => {
            const selected = minutes === value;
            return (
              <MotionPressable
                key={minutes}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={minutes ? t('{minutes} минут', { minutes }) : t('Без запаса')}
                className={cn(
                  'h-[54px] flex-1 items-center justify-center rounded-[18px] border-2',
                  selected ? 'border-action bg-action' : 'border-divider bg-canvas',
                )}
                onPress={() => onChange(minutes)}
              >
                <Text className={cn(APP_TEXT.mediumStrong, selected ? 'text-on-action' : 'text-ink')}>
                  {minutes ? t('{minutes} мин', { minutes }) : t('Нет')}
                </Text>
              </MotionPressable>
            );
          })}
        </View>
        <View className="mt-[18px] rounded-[24px] bg-feature p-[18px]">
          <Text className={cn(APP_TEXT.medium, 'text-feature-muted')}>
            {t('Пример: дорога {travel} мин, сборы {prep} мин', {
              travel: EXAMPLE.travel,
              prep: EXAMPLE.preparation,
            })}
          </Text>
          <View className="mt-4 flex-row justify-between">
            {steps.map(([name, minutes]) => (
              <View key={name} className="items-center">
                <Text className={cn(APP_TEXT.large, 'text-on-feature tabular-nums')}>
                  {formatMinutes(minutes)}
                </Text>
                <Text className={cn(APP_TEXT.medium, 'text-feature-muted')}>{name}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
