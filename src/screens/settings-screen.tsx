import { BackButton } from '../components/back-button';
import { useTheme } from '../components/theme-provider';
import { THEME_LABELS } from '../constants/theme';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MotionPressable as Pressable } from '../components/motion/motion-pressable';
import { APP_TEXT } from '../constants/typography';
import { cn } from '../utils/cn';

import { expo } from '../../app.json';
import { MAX_GROUPS } from '../constants/groups';
import { MAX_TEMPLATES } from '../constants/templates';

type SettingsScreenProps = {
  onBack: () => void;
  onAboutPress: () => void;
  onAppearancePress: () => void;
  onBufferPress: () => void;
  bufferMinutes: number;
  onBackupPress: () => void;
  lastBackup: string;
  onGroupsPress: () => void;
  onNotificationsPress: () => void;
  onTemplatesPress: () => void;
  notificationStatus: string;
  groupCount: number;
  templateCount: number;
};

const SETTINGS_ITEMS = [
  {
    id: 'groups',
    title: 'Группы',
  },
  {
    id: 'templates',
    title: 'Шаблоны встреч',
  },
  {
    id: 'buffer',
    title: 'Запас времени',
  },
  {
    id: 'backup',
    title: 'Резервная копия',
  },
  {
    id: 'notifications',
    title: 'Уведомления',
  },
  {
    id: 'theme',
    title: 'Тема',
  },
  {
    id: 'about',
    title: 'О приложении',
  },
] as const;

export function SettingsScreen({
  onBack,
  onAboutPress,
  onAppearancePress,
  onBufferPress,
  bufferMinutes,
  onBackupPress,
  lastBackup,
  onGroupsPress,
  onNotificationsPress,
  onTemplatesPress,
  notificationStatus,
  groupCount,
  templateCount,
}: SettingsScreenProps) {
  const { colors, preference } = useTheme();
  const insets = useSafeAreaInsets();
  const values = {
    groups: groupCount + ' из ' + MAX_GROUPS,
    templates: templateCount + ' из ' + MAX_TEMPLATES,
    buffer: bufferMinutes ? bufferMinutes + ' мин' : 'Нет',
    backup: lastBackup,
    notifications: notificationStatus,
    theme: THEME_LABELS[preference],
    about: expo.version,
  };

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
        <View className="w-full max-w-[596px] self-center px-[18px]">
          <View className="h-[45px] flex-row items-center justify-between">
            <Text className={cn(APP_TEXT.large, 'flex-1 pr-3 text-ink')}>
              Настройки
            </Text>
            <BackButton onPress={onBack} />
          </View>

          <View className="mt-7 overflow-hidden rounded-[24px] border-[2.5px] border-outline bg-canvas">
            {SETTINGS_ITEMS.map((item, index) => {
              return (
                <Pressable
                  accessibilityLabel={item.title + ', ' + values[item.id]}
                  accessibilityRole="button"
                  className="min-h-[62px] flex-row items-center gap-2 px-[18px] py-3"
                  key={item.title}
                  onPress={
                    item.id === 'groups'
                      ? onGroupsPress
                      : item.id === 'templates'
                        ? onTemplatesPress
                        : item.id === 'buffer'
                          ? onBufferPress
                        : item.id === 'backup'
                          ? onBackupPress
                        : item.id === 'notifications'
                          ? onNotificationsPress
                          : item.id === 'about'
                            ? onAboutPress
                            : onAppearancePress
                  }
                  style={
                    index < SETTINGS_ITEMS.length - 1
                      ? {
                          borderBottomColor: colors.divider,
                          borderBottomWidth: 1.5,
                        }
                      : undefined
                  }
                >
                  <Text
                    className={cn(APP_TEXT.mediumStrong, 'flex-1 text-ink')}
                  >
                    {item.title}
                  </Text>
                  <Text
                    className={cn(
                      APP_TEXT.medium,
                      'max-w-[50%] text-right text-muted',
                    )}
                  >
                    {values[item.id]}
                  </Text>
                  <Text className="font-manrope text-[22px] text-placeholder">
                    ›
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
