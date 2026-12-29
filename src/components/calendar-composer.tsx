import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_TEXT } from '../constants/typography';
import {
  localDay,
  type CalendarNote,
  type CalendarSlot,
} from '../utils/calendar';
import { formatResolvedDate, toLocalDateId } from '../utils/date';
import { formatTimeInput, parseTime } from '../utils/time';
import { DeleteConfirmationModal } from './delete-confirmation-modal';
import { KeypadHost, NumberField, type KeypadHandle } from './keypad';
import { MotionModal } from './motion/motion-modal';
import { MotionPressable as Button } from './motion/motion-pressable';
import { useTheme } from './theme-provider';
import { t } from '../i18n/translate';

export type CreateFromCalendar = (
  slot: CalendarSlot,
  kind: 'meeting' | 'reminder',
) => void;

type Props = {
  slot: CalendarSlot;
  note?: CalendarNote;
  onClose: () => void;
  onCreate: CreateFromCalendar;
  onSave: (note: CalendarNote) => void;
  onDelete: (id: string) => void;
};

export function CalendarComposer({
  slot,
  note,
  onClose,
  onCreate,
  onSave,
  onDelete,
}: Props) {
  const { colors } = useTheme();
  const [compact, setCompact] = useState(false);
  const insets = useSafeAreaInsets();
  const keypad = useRef<KeypadHandle>(null);
  const [time, setTime] = useState(slot.arrivalTime);
  const [writing, setWriting] = useState(Boolean(note));
  const [body, setBody] = useState(note?.place ?? '');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const { eventDate } = slot;
  const date = localDay(eventDate);
  const now = new Date();
  const minutes = parseTime(time);
  const past =
    eventDate < toLocalDateId(now) ||
    (eventDate === toLocalDateId(now) &&
      minutes !== null &&
      minutes <= now.getHours() * 60 + now.getMinutes());

  function submit(kind: 'meeting' | 'reminder' | 'note') {
    if (minutes === null) return setError(t('Введите время в формате ЧЧ:ММ.'));
    if (kind !== 'note') {
      if (past) return setError(t('Выберите время в будущем.'));
      onCreate({ eventDate, arrivalTime: time }, kind);
    } else if (body.trim()) {
      onSave({
        ...note,
        id: note?.id ?? 'note-' + Date.now(),
        kind,
        place: body.trim(),
        arrivalTime: time,
        eventDate,
      });
    }
  }

  if (deleting && note)
    return (
      <DeleteConfirmationModal
        visible
        description={t('Заметка исчезнет из календаря.')}
        onCancel={() => setDeleting(false)}
        onConfirm={() => onDelete(note.id)}
      />
    );

  return (
    <MotionModal
      transparent
      visible
      onRequestClose={() => {
        // Android Back closes the keypad first, then the card.
        if (!keypad.current?.close()) onClose();
      }}
    >
      <KeypadHost ref={keypad} className="bg-overlay">
        <KeyboardAvoidingView className="flex-1" behavior="padding">
          {/* Padding covers only remaining overlap after a native resize. Only the field should shrink
              or scroll; a parent ScrollView can pan the whole sheet on focus. */}
          <View
            className="flex-1 justify-end px-[18px]"
            onLayout={({ nativeEvent }) =>
              setCompact(nativeEvent.layout.height < 470)
            }
          >
            <Button
              className="absolute inset-0"
              accessibilityLabel={t('Закрыть')}
              onPress={onClose}
            />
            <View
              className="w-full max-w-[560px] self-center rounded-[24px] bg-sheet"
              style={{
                flexShrink: 1,
                marginTop: 8,
                marginBottom: compact ? 8 : insets.bottom + 18,
                padding: compact ? 12 : 18,
                gap: compact ? 8 : 12,
              }}
            >
              <View className="flex-row items-center justify-between">
                <Text
                  className={APP_TEXT.large + ' flex-1 text-ink'}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatResolvedDate(date)}
                </Text>
                <View className="w-24">
                  <NumberField
                    id="time"
                    accessibilityLabel={t('Время записи')}
                    className="h-12 justify-center rounded-2xl bg-canvas"
                    maxLength={5}
                    onChangeText={(value) => {
                      setTime(formatTimeInput(value, time));
                      setError('');
                    }}
                    placeholder="14:30"
                    value={time}
                  />
                </View>
              </View>
              {error || (!writing && past) ? (
                <Text className={APP_TEXT.medium + ' text-ink'}>
                  {error || t('Для встречи или напоминания выберите будущее время.')}
                </Text>
              ) : null}
              {writing ? (
                <>
                  <TextInput
                    autoFocus
                    multiline
                    scrollEnabled
                    accessibilityLabel={t('Текст заметки')}
                    maxLength={1000}
                    placeholder={t('Текст заметки')}
                    placeholderTextColor={colors.placeholder}
                    className={
                      APP_TEXT.medium + ' rounded-2xl bg-canvas p-4 text-ink'
                    }
                    style={{
                      textAlignVertical: 'top',
                      height: 128,
                      flexShrink: 1,
                      minHeight: 56,
                    }}
                    cursorColor={colors.wine}
                    selectionColor={colors.wine}
                    selectionHandleColor={colors.wine}
                    value={body}
                    onChangeText={setBody}
                  />
                  <Button
                    disabled={!body.trim()}
                    className="h-12 items-center justify-center rounded-2xl bg-action"
                    style={{ opacity: body.trim() ? 1 : 0.5 }}
                    onPress={() => submit('note')}
                  >
                    <Text className={APP_TEXT.mediumStrong + ' text-on-action'}>
                      {t('Сохранить заметку')}
                    </Text>
                  </Button>
                </>
              ) : (
                <>
                  {(['meeting', 'reminder'] as const).map((kind) => (
                    <Button
                      key={kind}
                      className="h-12 justify-center rounded-2xl bg-canvas px-4"
                      onPress={() => submit(kind)}
                    >
                      <Text className={APP_TEXT.mediumStrong + ' text-ink'}>
                        {kind === 'meeting' ? t('Встреча') : t('Напоминание')}
                      </Text>
                    </Button>
                  ))}
                  <Button
                    className="h-12 flex-row items-center justify-between rounded-2xl bg-canvas px-4"
                    onPress={() => setWriting(true)}
                  >
                    <Text className={APP_TEXT.mediumStrong + ' text-ink'}>
                      {t('Заметка')}
                    </Text>
                    <Text className={APP_TEXT.medium + ' text-muted'}>
                      {t('Без уведомления')}
                    </Text>
                  </Button>
                </>
              )}
              <View className="flex-row">
                {note && (
                  <Button
                    className="h-11 flex-1 items-center justify-center"
                    onPress={() => setDeleting(true)}
                  >
                    <Text className={APP_TEXT.mediumStrong + ' text-wine'}>
                      {t('Удалить заметку')}
                    </Text>
                  </Button>
                )}
                <Button
                  className="h-11 flex-1 items-center justify-center"
                  onPress={onClose}
                >
                  <Text className={APP_TEXT.mediumStrong + ' text-ink'}>
                    {t('Отмена')}
                  </Text>
                </Button>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </KeypadHost>
    </MotionModal>
  );
}
