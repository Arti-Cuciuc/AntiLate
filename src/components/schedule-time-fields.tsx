import { Text, TextInput, View } from 'react-native';
import { APP_TEXT as T } from '../constants/typography';
import { formatTimeInput } from '../utils/time';
import { useTheme } from './theme-provider';
import { t } from '../i18n/translate';

export function ScheduleTimeFields({
  time,
  travel,
  prep,
  setTime,
  setTravel,
  setPrep,
}: {
  time: string;
  travel: string;
  prep: string;
  setTime: (value: string) => void;
  setTravel: (value: string) => void;
  setPrep: (value: string) => void;
}) {
  const { colors } = useTheme();
  const fields = [
    { label: t('БЫТЬ К'), value: time, set: setTime },
    { label: t('В ДОРОГЕ'), value: travel, set: setTravel },
    { label: t('НА СБОРЫ'), value: prep, set: setPrep },
  ];
  return (
    <View className="flex-row gap-2">
      {fields.map(({ label, value, set }, index) => (
        <View key={label} className="flex-1 gap-[7px]">
          <Text adjustsFontSizeToFit numberOfLines={1} className={T.mediumStrong + ' ml-3 text-ink'}>{label}</Text>
          <View className="h-[54px] flex-row items-center rounded-[18px] border-[2.5px] border-outline bg-canvas px-3">
            <TextInput
              accessibilityLabel={index ? t('{name} в минутах', { name: label }) : label}
              keyboardType="number-pad"
              className={T.large + ' h-full flex-1 p-0 tabular-nums text-ink'}
              maxLength={index ? 3 : 5}
              value={value}
              selectTextOnFocus
              selectionColor={colors.wine}
              placeholderTextColor={colors.placeholder}
              placeholder={index ? '30' : '14:30'}
              onChangeText={(v) =>
                set(index ? v.replace(/\D/g, '') : formatTimeInput(v, value))
              }
            />
            {index > 0 && (
              <Text pointerEvents="none" className={T.small + ' text-muted'}>
                {t('мин')}
              </Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}
