import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '../components/back-button';
import { LanguageOptions } from '../components/language-options';
import { useLanguage } from '../components/language-provider';
import { APP_TEXT } from '../constants/typography';
import { t } from '../i18n/translate';
import { cn } from '../utils/cn';

export function LanguageScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { storageError } = useLanguage();

  return (
    <View className="flex-1 bg-paper">
      <ScrollView
        contentContainerStyle={{
          paddingTop: Math.max(insets.top + 14, 30),
          paddingBottom: Math.max(insets.bottom + 30, 44),
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[596px] self-center px-[18px]">
          <View className="h-[45px] flex-row items-center justify-between">
            <Text className={cn(APP_TEXT.large, 'flex-1 pr-3 text-ink')}>{t('Язык')}</Text>
            <BackButton onPress={onBack} />
          </View>
          <View className="mt-7">
            <LanguageOptions withSystem />
          </View>
          <Text className={cn(APP_TEXT.small, 'mt-5 px-1 text-muted')}>
            {t('Ваши встречи, группы и заметки остаются такими, как вы их написали.')}
          </Text>
          {storageError ? (
            <Text accessibilityRole="alert" className={cn(APP_TEXT.small, 'mt-4 text-error')}>
              {storageError}
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
