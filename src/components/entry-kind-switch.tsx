import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { MOTION_TIMING } from '../constants/motion';
import { APP_TEXT } from '../constants/typography';
import { useAppReducedMotion } from './motion/motion-provider';
import { MotionPressable } from './motion/motion-pressable';
import { useTheme } from './theme-provider';
import { t } from '../i18n/translate';

const options = [
  { value: 'meeting', label: 'Встреча' },
  { value: 'reminder', label: 'Напоминание' },
] as const;

type EntryKind = (typeof options)[number]['value'];

export function EntryKindSwitch({
  value,
  onChange,
}: {
  value: EntryKind;
  onChange: (value: EntryKind) => void;
}) {
  const { colors } = useTheme();
  const reducedMotion = useAppReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const progress = useSharedValue(value === 'reminder' ? 1 : 0);
  const segmentWidth = trackWidth / options.length;

  useEffect(() => {
    progress.value = withTiming(value === 'reminder' ? 1 : 0, {
      ...MOTION_TIMING,
      duration: reducedMotion ? 0 : MOTION_TIMING.duration,
    });
  }, [progress, reducedMotion, value]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * segmentWidth }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      className="mr-3 max-w-[280px] flex-1 rounded-full border border-divider bg-canvas p-[3px]"
    >
      <View
        className="relative flex-row"
        onLayout={({ nativeEvent }) => setTrackWidth(nativeEvent.layout.width)}
      >
        <Animated.View
          pointerEvents="none"
          className="absolute bottom-0 left-0 top-0 rounded-full"
          style={[
            { width: segmentWidth, backgroundColor: colors.action },
            indicatorStyle,
          ]}
        />
        {options.map((option) => {
          const selected = option.value === value;

          return (
            <MotionPressable
              key={option.value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              className="min-h-[40px] flex-1 items-center justify-center px-1"
              onPress={() => onChange(option.value)}
            >
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                className={APP_TEXT.mediumStrong}
                style={{ color: selected && segmentWidth > 0 ? colors.onAction : colors.ink }}
              >
                {t(option.label)}
              </Text>
            </MotionPressable>
          );
        })}
      </View>
    </View>
  );
}
