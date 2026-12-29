import { Text, View } from 'react-native';

import { LANGUAGE_NAMES } from '../constants/languages';
import { APP_TEXT } from '../constants/typography';
import { LANGUAGES, t, type LanguagePreference } from '../i18n/translate';
import { cn } from '../utils/cn';
import { useLanguage } from './language-provider';
import { MotionPressable as Pressable } from './motion/motion-pressable';

/** Shared by the first launch and the settings. A tap applies the language at once. */
export function LanguageOptions({ withSystem = false }: { withSystem?: boolean }) {
  const { language, preference, setPreference } = useLanguage();
  const options: LanguagePreference[] = withSystem ? ['system', ...LANGUAGES] : [...LANGUAGES];
  const current = withSystem ? preference : language;

  return (
    <View
      accessibilityRole="radiogroup"
      className="overflow-hidden rounded-[24px] border-[2.5px] border-outline bg-canvas"
    >
      {options.map((option, index) => {
        const selected = option === current;
        const name = option === 'system' ? t('Как в системе') : LANGUAGE_NAMES[option];
        return (
          <View key={option}>
            {index > 0 && <View className="h-px bg-divider" />}
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={name}
              className="min-h-[62px] flex-row items-center gap-3 px-[18px] py-3"
              onPress={() => setPreference(option)}
            >
              <Text className={cn(APP_TEXT.mediumStrong, 'flex-1 text-ink')}>{name}</Text>
              <View
                className={cn(
                  'h-5 w-5 items-center justify-center rounded-full border-2',
                  selected ? 'border-ink' : 'border-divider',
                )}
              >
                {selected ? <View className="h-2.5 w-2.5 rounded-full bg-action" /> : null}
              </View>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
