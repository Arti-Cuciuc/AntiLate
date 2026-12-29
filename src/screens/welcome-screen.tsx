import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LanguageOptions } from '../components/language-options';
import { useLanguage } from '../components/language-provider';
import { MotionPressable } from '../components/motion/motion-pressable';
import { useTheme } from '../components/theme-provider';
import { Wordmark } from '../components/wordmark';
import { APP_TEXT } from '../constants/typography';
import { t } from '../i18n/translate';
import { cn } from '../utils/cn';

/** Shown once, until a language is confirmed. The phone's language is already selected. */
export function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { confirm } = useLanguage();

  return (
    <View className="flex-1 bg-paper">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: Math.max(insets.top + 14, 30),
          paddingBottom: 18,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[596px] flex-1 self-center px-[18px]">
          <View className="rounded-[24px] bg-feature p-[18px]">
            <Wordmark color={colors.onFeature} />
            <Text className={cn(APP_TEXT.medium, 'mt-3 text-on-feature')}>
              {t('Спокойно собраться. Вовремя выйти.')}
            </Text>
          </View>
          <Text
            accessibilityRole="header"
            className={cn(APP_TEXT.large, 'mb-4 mt-8 text-ink')}
          >
            {t('Выберите язык')}
          </Text>
          <LanguageOptions />
          <Text className={cn(APP_TEXT.small, 'mt-4 px-1 text-muted')}>
            {t('Язык можно поменять в настройках.')}
          </Text>
        </View>
      </ScrollView>
      <View
        className="w-full max-w-[596px] self-center px-[18px] pt-2"
        style={{ paddingBottom: Math.max(insets.bottom + 14, 28) }}
      >
        <MotionPressable
          accessibilityRole="button"
          className="h-[58px] items-center justify-center rounded-[20px] bg-action"
          onPress={confirm}
        >
          <Text className={cn(APP_TEXT.mediumStrong, 'text-on-action')}>{t('Продолжить')}</Text>
        </MotionPressable>
      </View>
    </View>
  );
}
