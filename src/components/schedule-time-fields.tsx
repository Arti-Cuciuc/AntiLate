import { Text, View } from 'react-native';
import { APP_TEXT as T } from '../constants/typography';
import { formatTimeInput } from '../utils/time';
import { NumberField } from './keypad';
import { t } from '../i18n/translate';

// The template form has its own time fields under the same keypad.
const ids = ['change-time', 'change-travel', 'change-prep'];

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
          <NumberField
            id={ids[index]}
            next={ids[index + 1]}
            accessibilityLabel={index ? t('{name} в минутах', { name: label }) : label}
            className="h-[54px] rounded-[18px] border-[2.5px] border-outline bg-canvas px-3"
            maxLength={index ? 3 : 5}
            value={value}
            placeholder={index ? '30' : '14:30'}
            suffix={index ? t('мин') : undefined}
            onChangeText={(v) =>
              set(index ? v.replace(/\D/g, '') : formatTimeInput(v, value))
            }
          />
        </View>
      ))}
    </View>
  );
}
