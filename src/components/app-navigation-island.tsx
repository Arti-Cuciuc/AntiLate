import { useTheme } from './theme-provider';
import { Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';

import { MotionPressable as Pressable } from './motion/motion-pressable';
import {
  APP_NAV_HEIGHT,
  CONTENT_MAX_WIDTH,
  getAppNavigationTop,
  PAGE_GUTTER,
} from '../constants/layout';
import { Wordmark } from './wordmark';
import Svg, { Path, Rect } from 'react-native-svg';
import { SettingsIcon } from './settings-icon';
import { t } from '../i18n/translate';

function islandWidth(width: number, progress: number) {
  'worklet';
  const expanded = Math.min(width - PAGE_GUTTER * 2, CONTENT_MAX_WIDTH);
  return interpolate(progress, [0, 1], [expanded, expanded * 0.85], Extrapolation.CLAMP);
}

export function CalendarShortcut({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Stay aligned with the expanded navbar, even while it contracts.
  const right = (width - islandWidth(width, 0)) / 2 + 1.5 + 8 + 20 - APP_NAV_HEIGHT / 2;
  return (
    <View
      className="absolute"
      style={{ right, bottom: bottom + PAGE_GUTTER }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Открыть календарь')}
        className="items-center justify-center rounded-full bg-action"
        style={{ width: APP_NAV_HEIGHT, height: APP_NAV_HEIGHT }}
        hitSlop={4}
        onPress={onPress}
      >
        <Svg
          width={28}
          height={28}
          viewBox="0 0 24 24"
          fill="none"
          stroke={colors.onAction}
          strokeWidth={2}
          strokeLinecap="round"
        >
          <Rect x="3" y="5" width="18" height="16" rx="4" />
          <Path d="M8 3v4m8-4v4M3 10h18M8 15h2m4 0h2" />
        </Svg>
      </Pressable>
    </View>
  );
}

type AppNavigationIslandProps = {
  collapseProgress: SharedValue<number>;
  onAddPress: () => void;
  onHomePress: () => void;
  onSettingsPress: () => void;
};

export function AppNavigationIsland({
  collapseProgress,
  onAddPress,
  onHomePress,
  onSettingsPress,
}: AppNavigationIslandProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const animatedWidthStyle = useAnimatedStyle(() => ({
    width: islandWidth(windowWidth, collapseProgress.value),
  }));

  return (
    <View
      className="absolute inset-x-0 z-50 items-center"
      pointerEvents="box-none"
      style={{ top: getAppNavigationTop(insets.top) }}
    >
      <Animated.View
        className="relative flex-row items-center justify-between rounded-[28px] border-[1.5px] border-nav-border bg-nav px-2"
        style={[{ height: APP_NAV_HEIGHT }, animatedWidthStyle]}
      >
        <Pressable
          accessibilityLabel={t('Открыть настройки')}
          accessibilityRole="button"
          className="h-10 w-10 items-center justify-center rounded-[20px] active:bg-[rgba(28,26,25,0.08)]"
          hitSlop={4}
          onPress={onSettingsPress}
        >
          <SettingsIcon color={colors.ink} size={25} strokeWidth={2.4} />
        </Pressable>

        <Pressable
          accessibilityLabel={t('На главный экран')}
          accessibilityRole="button"
          className="flex-1 h-10 items-center justify-center"
          onPress={onHomePress}
        >
          <Wordmark color={colors.ink} />
        </Pressable>

        <Pressable
          accessibilityLabel={t('Добавить встречу или напоминание')}
          accessibilityRole="button"
          className="h-10 w-10 items-center justify-center rounded-[20px] bg-action"
          hitSlop={4}
          onPress={onAddPress}
        >
          <Text
            className="-mt-0.5 text-center font-manrope-extrabold text-[26px] leading-[30px] text-on-action"
            style={{
              includeFontPadding: false,
              textAlignVertical: 'center',
            }}
          >
            +
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
