import { ScrollView, Text } from 'react-native';

import { APP_TEXT } from '../constants/typography';
import type { PlaceSuggestion } from '../utils/place-suggestions';
import { MotionPressable } from './motion/motion-pressable';

type Props = {
  places: PlaceSuggestion[];
  onSelect: (place: PlaceSuggestion) => void;
};

export function PlaceSuggestions({ places, onSelect }: Props) {
  if (!places.length) return null;
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 6, paddingRight: 2 }}
    >
      {places.map((item) => (
        <MotionPressable
          key={item.key}
          accessibilityRole="button"
          accessibilityLabel={`${item.place}, в дороге ${item.travelMinutes} минут, на сборы ${item.preparationMinutes} минут`}
          className="min-h-[44px] max-w-[220px] justify-center rounded-[16px] border-[1.5px] border-divider bg-canvas px-3 py-1"
          onPress={() => onSelect(item)}
        >
          <Text className={APP_TEXT.mediumStrong + ' text-ink'} numberOfLines={1}>
            {item.place}
          </Text>
          <Text className={APP_TEXT.small + ' text-muted'} numberOfLines={1}>
            Дорога {item.travelMinutes} · Сборы {item.preparationMinutes}
          </Text>
        </MotionPressable>
      ))}
    </ScrollView>
  );
}
