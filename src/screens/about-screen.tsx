import { Wordmark } from '../components/wordmark';
import { useTheme } from '../components/theme-provider';
import { expo } from '../../app.json';
import { Linking, ScrollView, Text, View } from 'react-native';
import { showMessage } from '../components/message-modal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MotionPressable as Pressable } from '../components/motion/motion-pressable';
import { APP_TEXT } from '../constants/typography';
import { cn } from '../utils/cn';
import { getLanguage, t } from '../i18n/translate';

type AboutScreenProps = {
  onBack: () => void;
};

const SITE_URL = 'https://antilate.vercel.app';

function openPrivacyPolicy() {
  // The site has two languages: Russian and English.
  const url = SITE_URL + (getLanguage() === 'ru' ? '/privacy/' : '/en/privacy/');
  Linking.openURL(url).catch(() => {
    showMessage(t('Не удалось открыть страницу'), url);
  });
}

const ABOUT_SECTIONS = [
  {
    id: 'features',
    title: 'Возможности',
    description:
      'Планируйте встречи и напоминания, создавайте повторяющиеся шаблоны и оставляйте заметки в календаре. AntiLate рассчитает время сборов и выхода.',
  },
  {
    id: 'privacy',
    title: 'Ваши данные',
    description:
      'Данные хранятся на устройстве без аккаунта. Прошедшие встречи и напоминания видны только в календаре за последние 30 дней. Заметки остаются, пока вы их не удалите.',
  },
] as const;

export function AboutScreen({ onBack }: AboutScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-paper">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: Math.max(insets.bottom + 30, 44),
          paddingTop: Math.max(insets.top + 14, 30),
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[596px] flex-1 self-center px-[18px]">
          <View className="h-[45px] flex-row items-center justify-between">
            <Text
              className={cn(APP_TEXT.large, 'flex-1 pr-3 text-ink')}
              style={{ includeFontPadding: false }}
            >
              {t('О приложении')}
            </Text>
            <Pressable
              accessibilityLabel={t('Вернуться к настройкам')}
              accessibilityRole="button"
              className="h-[45px] w-[45px] items-center justify-center rounded-[22.5px] border-[2.5px] border-outline"
              onPress={onBack}
            >
              <Text
                className="-mt-0.5 font-manrope text-[24px] leading-7 text-ink"
                style={{ includeFontPadding: false }}
              >
                ←
              </Text>
            </Pressable>
          </View>

          <View className="mt-6 rounded-[24px] bg-feature p-[18px]">
            <Wordmark color={colors.onFeature} />
            <Text
              selectable
              className={cn(APP_TEXT.medium, 'mt-3 text-on-feature')}
            >
              {t('Спокойно собраться. Вовремя выйти.')}
            </Text>
          </View>

          <View className="mt-[18px] overflow-hidden rounded-[24px] border-[2.5px] border-outline bg-canvas">
            {ABOUT_SECTIONS.map((section, index) => (
              <View
                className="px-[18px] py-[16px]"
                key={section.id}
                style={
                  index < ABOUT_SECTIONS.length - 1
                    ? {
                        borderBottomColor: colors.divider,
                        borderBottomWidth: 1.5,
                      }
                    : undefined
                }
              >
                <Text
                  selectable
                  className={cn(APP_TEXT.mediumStrong, 'text-ink')}
                >
                  {t(section.title)}
                </Text>
                <Text
                  selectable
                  className={cn(APP_TEXT.small, 'mt-2 text-muted')}
                >
                  {t(section.description)}
                </Text>
              </View>
            ))}
          </View>

          <Pressable
            accessibilityLabel={t('Политика конфиденциальности, откроется в браузере')}
            accessibilityRole="link"
            className="mt-[18px] flex-row items-center justify-between rounded-[20px] border-[2.5px] border-outline bg-canvas px-[18px] py-[16px]"
            onPress={openPrivacyPolicy}
          >
            <Text className={cn(APP_TEXT.mediumStrong, 'flex-1 pr-3 text-ink')}>
              {t('Политика конфиденциальности')}
            </Text>
            <Text className="font-manrope text-[22px] text-placeholder">›</Text>
          </Pressable>

          <View className="mt-[18px] flex-row items-center justify-between rounded-[20px] border-[2.5px] border-outline bg-canvas px-[18px] py-[16px]">
            <Text selectable className={cn(APP_TEXT.mediumStrong, 'text-ink')}>
              {t('Версия')}
            </Text>
            <Text
              selectable
              className={cn(APP_TEXT.medium, 'text-muted')}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {expo.version}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
