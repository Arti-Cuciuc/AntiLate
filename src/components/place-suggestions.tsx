import { Text, View } from 'react-native';

import { APP_TEXT } from '../constants/typography';
import { t } from '../i18n/translate';
import type { PlaceSuggestion } from '../utils/place-suggestions';
import { MotionPressable } from './motion/motion-pressable';

type Props = {
  places: PlaceSuggestion[];
  onSelect: (place: PlaceSuggestion) => void;
};

const COLUMNS = [0, 1, 2];

/** Up to three habits in the same three columns as the time fields of the form. */
export function PlaceSuggestions({ places, onSelect }: Props) {
  if (!places.length) return null;
  return (
    <View className="mt-px flex-row gap-2">
      {COLUMNS.map((column) => {
        const item = places[column];
        // An empty column keeps one or two suggestions the same size as three.
        if (!item) return <View key={column} className="flex-1" />;
        return (
          <View key={item.key} className="flex-1">
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel={t('{place}, в дороге {travel} минут, на сборы {prep} минут', {
                place: item.place,
                travel: item.travelMinutes,
                prep: item.preparationMinutes,
              })}
              className="h-[52px] justify-center rounded-[18px] border-[1.5px] border-divider bg-canvas px-3"
              onPress={() => onSelect(item)}
            >
              <Text className={APP_TEXT.mediumStrong + ' text-ink'} numberOfLines={1}>
                {item.place}
              </Text>
              <Text className={APP_TEXT.small + ' mt-0.5 text-muted'} numberOfLines={1}>
                {t('Дорога {travel} мин', { travel: item.travelMinutes })}
              </Text>
            </MotionPressable>
          </View>
        );
      })}
    </View>
  );
}
