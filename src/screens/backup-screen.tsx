import { useEffect } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '../components/back-button';
import { DeleteConfirmationModal } from '../components/delete-confirmation-modal';
import { MotionPressable } from '../components/motion/motion-pressable';
import { APP_TEXT } from '../constants/typography';
import type { useBackup } from '../hooks/use-backup';
import { describeBackup } from '../utils/backup';
import { cn } from '../utils/cn';
import { formatResolvedDate } from '../utils/date';
import { isFutureEvent } from '../utils/events';

type Props = ReturnType<typeof useBackup> & { onBack: () => void };

export function BackupScreen({
  data,
  isSupported,
  lastBackup,
  isBusy,
  message,
  candidate,
  canUndo,
  save,
  choose,
  restore,
  cancel,
  undo,
  reset,
  onBack,
}: Props) {
  const insets = useSafeAreaInsets();
  useEffect(() => reset, [reset]);
  const disabled = isBusy || !isSupported;
  const describe = (value: typeof data) => describeBackup(value, (event) => isFutureEvent(event));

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
            <Text className={cn(APP_TEXT.large, 'flex-1 pr-3 text-ink')}>
              Резервная копия
            </Text>
            <BackButton onPress={onBack} />
          </View>
          <Text className={cn(APP_TEXT.medium, 'mt-6 text-muted')}>
            Сохраните файл в облако или отправьте себе. С ним встречи вернутся на новый телефон или после переустановки.
          </Text>

          <View className="mt-4 rounded-[24px] bg-feature p-[18px]">
            <Text className={cn(APP_TEXT.medium, 'text-feature-muted')}>Сейчас в AntiLate</Text>
            <Text className={cn(APP_TEXT.mediumStrong, 'mt-2 text-on-feature')}>{describe(data)}</Text>
            <Text className={cn(APP_TEXT.medium, 'mt-4 text-feature-muted')}>
              {lastBackup ? `Последняя копия: ${lastBackup}` : 'Копий с этого телефона ещё не было'}
            </Text>
          </View>

          <MotionPressable
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            className={cn('mt-[18px] h-[58px] items-center justify-center rounded-[20px] bg-action', disabled && 'opacity-50')}
            disabled={disabled}
            onPress={() => void save()}
          >
            <Text className={cn(APP_TEXT.mediumStrong, 'text-on-action')}>Сохранить копию</Text>
          </MotionPressable>
          <MotionPressable
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            className={cn('mt-3 h-[58px] items-center justify-center rounded-[20px] border-[2.5px] border-outline bg-canvas', disabled && 'opacity-50')}
            disabled={disabled}
            onPress={() => void choose()}
          >
            <Text className={cn(APP_TEXT.mediumStrong, 'text-ink')}>Восстановить из файла</Text>
          </MotionPressable>

          <View accessibilityLiveRegion="polite">
            {(message || !isSupported) && (
              <Text className={cn(APP_TEXT.medium, 'mt-4 text-center', message?.isError ? 'text-error' : 'text-ink')}>
                {message?.text ?? 'Для копий нужна новая версия приложения.'}
              </Text>
            )}
          </View>
          {canUndo && (
            <MotionPressable
              accessibilityRole="button"
              className="mt-1 h-11 items-center justify-center"
              onPress={undo}
            >
              <Text className={cn(APP_TEXT.mediumStrong, 'text-wine')}>Вернуть как было</Text>
            </MotionPressable>
          )}

          <Text className={cn(APP_TEXT.small, 'mt-6 text-muted')}>
            В файле обычный текст без пароля: места, время и заметки. Разрешения, звук и тему на новом телефоне нужно настроить заново.
          </Text>
        </View>
      </ScrollView>
      <DeleteConfirmationModal
        title="Заменить данные на телефоне?"
        confirmLabel="Заменить"
        description={
          candidate
            ? `Копия от ${formatResolvedDate(candidate.createdAt)}: ${describe(candidate.data)}.\n\nСейчас на телефоне: ${describe(data)}. Эти данные будут заменены.`
            : ''
        }
        visible={candidate !== null}
        onCancel={cancel}
        onConfirm={restore}
      />
    </View>
  );
}
