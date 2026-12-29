import { Text } from 'react-native';
import { MotionPressable } from './motion/motion-pressable';
import { t } from '../i18n/translate';

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <MotionPressable
      accessibilityLabel={t('Назад')}
      accessibilityRole="button"
      className="h-[45px] w-[45px] items-center justify-center rounded-[22.5px] border-[2.5px] border-outline"
      onPress={onPress}
    >
      <Text
        className="-mt-0.5 font-manrope text-[24px] leading-7 text-ink"
        style={{ includeFontPadding: false }}
      >
        ←
      </Text>
    </MotionPressable>
  );
}
