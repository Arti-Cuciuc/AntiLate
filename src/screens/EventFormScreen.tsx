import { useTheme } from '../components/theme-provider';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MotionPressable as Pressable } from '../components/motion/motion-pressable';
import { DateSelector } from '../components/DateSelector';
import { DeleteConfirmationModal } from '../components/delete-confirmation-modal';
import { EntryKindSwitch } from '../components/entry-kind-switch';
import { GroupPicker } from '../components/group-picker';
import {
  KeypadDismissArea,
  KeypadHost,
  NumberField,
  type KeypadHandle,
} from '../components/keypad';
import { showMessage } from '../components/message-modal';
import { PlaceSuggestions } from '../components/place-suggestions';
import { TemplatePickerModal } from '../components/template-picker-modal';
import { APP_TEXT, FORM_LABEL_TEXT } from '../constants/typography';
import { localDay, type CalendarSlot } from '../utils/calendar';
import type { DateChoice, PlannedEvent } from '../types/event';
import type { Group } from '../types/group';
import type { MeetingTemplate } from '../types/template';
import { cn } from '../utils/cn';
import {
  collectPlaces,
  matchPlaces,
  placeKey,
  type PlaceSuggestion,
} from '../utils/place-suggestions';
import {
  addDays,
  formatEventDateLabel,
  formatResolvedDate,
  resolveEventDay,
  toLocalDateId,
} from '../utils/date';
import {
  formatMinutes,
  formatTimeInput,
  getTimeInputError,
  parseTime,
} from '../utils/time';
import { monthName } from '../i18n/dates';
import { t } from '../i18n/translate';

type EventFormScreenProps = {
  groups: Group[];
  event?: PlannedEvent;
  events: PlannedEvent[];
  slot?: CalendarSlot;
  initialKind?: 'meeting' | 'reminder';
  templates?: MeetingTemplate[];
  onSubmit: (event: PlannedEvent) => void;
  onBack: () => void;
  onDelete?: () => void;
};

const inputFrameClassName =
  'h-[54px] rounded-[18px] border-[2.5px] border-outline bg-canvas px-4 text-ink';
const labelClassName = cn(FORM_LABEL_TEXT, 'text-ink');

export function EventFormScreen({
  groups,
  event,
  events,
  slot,
  initialKind = 'meeting',
  templates = [],
  onSubmit,
  onBack,
  onDelete,
}: EventFormScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const isShortFormScreen = height < 780;
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollOffset = useRef(0);
  const keypad = useRef<KeypadHandle>(null);
  const initialDate = event?.eventDate ?? slot?.eventDate;
  const [fixedDate, setFixedDate] = useState(initialDate);
  const today = new Date();
  const initialDateChoice: DateChoice =
    initialDate === toLocalDateId(addDays(today, 1))
      ? 'tomorrow'
      : initialDate && initialDate !== toLocalDateId(today)
        ? 'custom'
        : 'today';
  const [place, setPlace] = useState(event?.place ?? '');
  const [detail, setDetail] = useState(event?.detail ?? '');
  const [arrivalTime, setArrivalTime] = useState(event?.arrivalTime ?? slot?.arrivalTime ?? '');
  const [travelTime, setTravelTime] = useState(
    event ? String(event.travelMinutes) : '',
  );
  const [preparationTime, setPreparationTime] = useState(
    event ? String(event.preparationMinutes) : '',
  );
  const [dateChoice, setDateChoice] = useState<DateChoice>(initialDateChoice);
  const [customDay, setCustomDay] = useState(
    initialDateChoice === 'custom' && initialDate
      ? String(Number(initialDate.slice(-2)))
      : '',
  );
  const [groupId, setGroupId] = useState<string | null>(
    groups.some((group) => group.id === event?.groupId)
      ? (event?.groupId ?? null)
      : null,
  );
  const [isTemplatePickerVisible, setIsTemplatePickerVisible] = useState(false);
  const [isDeleteConfirmationVisible, setIsDeleteConfirmationVisible] =
    useState(false);
  const [error, setError] = useState('');
  const [kind, setKind] = useState(event?.kind ?? initialKind);
  const isReminder = kind === 'reminder';

  const arrivalMinutes = parseTime(arrivalTime);
  const arrivalTimeError = getTimeInputError(arrivalTime);
  const travelMinutes = Number(travelTime);
  const preparationMinutes = Number(preparationTime);
  const hasValidTravelTime =
    Number.isInteger(travelMinutes) &&
    travelMinutes > 0 &&
    travelMinutes <= 720;
  const hasValidPreparationTime =
    Number.isInteger(preparationMinutes) &&
    preparationMinutes > 0 &&
    preparationMinutes <= 720;
  const resolvedCustomDate = fixedDate ? localDay(fixedDate) : resolveEventDay(customDay, new Date());
  const resolvedMonth = resolvedCustomDate
    ? monthName(resolvedCustomDate.getMonth()) +
      (resolvedCustomDate.getFullYear() === new Date().getFullYear() ? '' : ' ' + resolvedCustomDate.getFullYear())
    : null;

  const places = useMemo(() => collectPlaces(events, templates), [events, templates]);
  const currentPlace = placeKey(place);
  // Once a place is chosen, editing its durations must not bring the row back
  // and shift the fields under the user's finger.
  const suggestions = isReminder || (event && place === event.place)
    ? []
    : matchPlaces(places, place).filter(
        (item) => item.key !== currentPlace || (!travelTime && !preparationTime),
      );

  const applyDurations = (item: PlaceSuggestion) => {
    setTravelTime(String(item.travelMinutes));
    setPreparationTime(String(item.preparationMinutes));
    if (groups.some((group) => group.id === item.groupId)) setGroupId(item.groupId);
    setError('');
  };

  const selectPlace = (item: PlaceSuggestion) => {
    setPlace(item.place);
    applyDurations(item);
    // Do not carry over the group of a previously chosen place.
    setGroupId(groups.some((group) => group.id === item.groupId) ? item.groupId : null);
    if (arrivalTime) Keyboard.dismiss();
    else keypad.current?.open('time');
  };

  // Typing a known name in full works like choosing it, but never replaces input.
  const completeTypedPlace = () => {
    const known = places.find((item) => item.key === currentPlace);
    if (known && !isReminder && !travelTime && !preparationTime) applyDurations(known);
  };

  const selectDateChoice = (choice: DateChoice) => {
    if (choice !== 'custom') setFixedDate(undefined);
    setDateChoice(choice);
    setError('');

    if (choice === 'custom') {
      setTimeout(() => {
        keypad.current?.open('day');
      }, 100);
    }
  };

  const handleDeletePress = () => {
    if (!onDelete) {
      return;
    }

    Keyboard.dismiss();
    keypad.current?.close();
    setIsDeleteConfirmationVisible(true);
  };

  const applyTemplate = (template: MeetingTemplate) => {
    setPlace(template.place);
    setDetail(template.detail ?? '');
    setArrivalTime(slot ? arrivalTime : template.arrivalTime ?? '');
    setTravelTime(String(template.travelMinutes));
    setPreparationTime(String(template.preparationMinutes));
    setGroupId(
      template.groupId && groups.some((group) => group.id === template.groupId)
        ? template.groupId
        : null,
    );
    setError('');
  };

  const handleTemplateSelect = (template: MeetingTemplate) => {
    const hasEnteredValues = Boolean(
      place ||
      detail ||
      arrivalTime ||
      travelTime ||
      preparationTime ||
      groupId,
    );

    if (!hasEnteredValues) {
      applyTemplate(template);
      return;
    }

    showMessage(
      t('Применить шаблон?'),
      t('Введённые данные заменятся. Выбранная дата останется без изменений.'),
      [
        { text: t('Отмена'), style: 'cancel' },
        { text: t('Применить'), onPress: () => applyTemplate(template) },
      ],
    );
  };

  const handleSubmit = () => {
    if (!place.trim()) {
      setError(
        isReminder ? t('Укажите название напоминания.') : t('Укажите место встречи.'),
      );
      return;
    }

    if (arrivalTimeError) {
      setError(arrivalTimeError);
      return;
    }

    if (arrivalMinutes === null) {
      setError(t('Введите время в формате ЧЧ:ММ, например 14:30.'));
      return;
    }

    if (!isReminder && !hasValidTravelTime) {
      setError(t('Укажите время в дороге от 1 до 720 минут.'));
      return;
    }

    if (!isReminder && !hasValidPreparationTime) {
      setError(t('Укажите время на сборы от 1 до 720 минут.'));
      return;
    }

    const now = new Date();
    const todayId = toLocalDateId(now);
    const customDateValue = resolveEventDay(customDay, now);
    const eventDate = fixedDate ?? (
      dateChoice === 'today'
        ? todayId
        : dateChoice === 'tomorrow'
          ? toLocalDateId(addDays(now, 1))
          : customDateValue
            ? toLocalDateId(customDateValue)
            : null);

    if (!eventDate) {
      setError(t('Укажите существующий день текущего или следующего месяца.'));
      return;
    }

    if (eventDate < todayId) {
      setError(t('Дата не может быть в прошлом.'));
      return;
    }

    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    if (
      eventDate === todayId &&
      arrivalMinutes <= currentMinutes &&
      !(event && event.eventDate === eventDate && event.arrivalTime === arrivalTime)
    ) {
      setError(t('Укажите время, которое ещё не прошло.'));
      return;
    }

    onSubmit({
      ...(isReminder ? { kind: 'reminder' as const } : {}),
      ...(event?.durationMinutes ? { durationMinutes: event.durationMinutes } : {}),
      id: event?.id ?? `event-${Date.now()}`,
      place: place.trim(),
      detail: detail.trim() || undefined,
      eventDate,
      arrivalTime,
      leaveTime: isReminder
        ? arrivalTime
        : formatMinutes(arrivalMinutes - travelMinutes),
      travelMinutes: isReminder ? 0 : travelMinutes,
      preparationMinutes: isReminder ? 0 : preparationMinutes,
      state: event?.state ?? 'planned',
      groupId: isReminder ? null : groupId,
    });
  };

  return (
    <KeypadHost
      ref={keypad}
      className="bg-paper"
      onReveal={(distance) =>
        scrollViewRef.current?.scrollTo({ y: scrollOffset.current + distance })
      }
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          ref={scrollViewRef}
          onScroll={(e) => {
            scrollOffset.current = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom: Math.max(
              insets.bottom + (isShortFormScreen ? 14 : 22),
              isShortFormScreen ? 24 : 34,
            ),
            paddingTop: Math.max(insets.top + 14, 30),
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <KeypadDismissArea className="w-full max-w-[596px] flex-1 self-center px-[18px]">
            <View className="min-h-[45px] flex-row items-center justify-between">
              {event ? (
                <Text
                  className={cn(APP_TEXT.large, 'flex-1 pr-3 text-ink')}
                  style={{ includeFontPadding: false }}
                >
                  {isReminder ? t('Напоминание') : t('Редактирование')}
                </Text>
              ) : (
                <EntryKindSwitch
                  value={kind}
                  onChange={(nextKind) => {
                    setKind(nextKind);
                    setError('');
                  }}
                />
              )}
              <Pressable
                accessibilityLabel={t('Вернуться назад')}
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

            <View
              className={isShortFormScreen ? 'mt-4 gap-3' : 'mt-6 gap-[17px]'}
            >
              <View className="gap-[7px]">
                <View className="ml-4 mr-1 flex-row items-center justify-between">
                  <Text className={labelClassName}>
                    {isReminder ? t('НАЗВАНИЕ') : t('МЕСТО')}
                  </Text>
                  {!isReminder && !event && templates.length > 0 ? (
                    <Pressable
                      accessibilityLabel={t('Выбрать шаблон встречи')}
                      accessibilityRole="button"
                      onPress={() => setIsTemplatePickerVisible(true)}
                    >
                      <Text className={cn(APP_TEXT.mediumStrong, 'text-ink')}>
                        {t('Из шаблона →')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <TextInput
                  accessibilityLabel={
                    isReminder ? t('Название напоминания') : t('Место встречи')
                  }
                  autoCapitalize="sentences"
                  className={cn(inputFrameClassName, APP_TEXT.medium)}
                  onChangeText={(value) => {
                    setPlace(value);
                    setError('');
                  }}
                  placeholder={
                    isReminder
                      ? t('Например, позвонить врачу')
                      : t('Например, Gym One')
                  }
                  placeholderTextColor={colors.placeholder}
                  onBlur={completeTypedPlace}
                  returnKeyType="next"
                  cursorColor={colors.wine}
                  selectionColor={colors.wine}
                  selectionHandleColor={colors.wine}
                  value={place}
                />
                <PlaceSuggestions places={suggestions} onSelect={selectPlace} />
              </View>

              <View className="gap-[7px]">
                <Text className={cn(labelClassName, 'ml-4')}>{t('КОММЕНТАРИЙ')}</Text>
                <TextInput
                  accessibilityLabel={t('Комментарий')}
                  className={cn(
                    inputFrameClassName,
                    APP_TEXT.medium,
                    'h-[76px] pt-[14px]',
                    isShortFormScreen && 'h-16 pt-3',
                  )}
                  maxLength={140}
                  multiline
                  onChangeText={setDetail}
                  placeholder={
                    isReminder
                      ? t('Необязательно')
                      : t('Например, встреча с Максимом')
                  }
                  placeholderTextColor={colors.placeholder}
                  cursorColor={colors.wine}
                  selectionColor={colors.wine}
                  selectionHandleColor={colors.wine}
                  style={{ textAlignVertical: 'top' }}
                  value={detail}
                />
              </View>

              <View className="flex-row gap-2">
                <View className="flex-1 gap-[7px]">
                  <Text className={cn(labelClassName, 'ml-4')}>
                    {isReminder ? t('НАПОМНИТЬ В') : t('БЫТЬ К')}
                  </Text>
                  <NumberField
                    id="time"
                    next={isReminder ? undefined : 'travel'}
                    accessibilityLabel={
                      isReminder ? t('Время напоминания') : t('Время встречи')
                    }
                    borderColor={
                      arrivalTimeError ? colors.error : colors.outline
                    }
                    className={inputFrameClassName}
                    maxLength={5}
                    onChangeText={(value) => {
                      setArrivalTime(formatTimeInput(value, arrivalTime));
                      setError('');
                    }}
                    placeholder="14:30"
                    value={arrivalTime}
                  />
                </View>

                {!isReminder && (
                  <>
                    <View className="flex-1 gap-[7px]">
                      <Text adjustsFontSizeToFit numberOfLines={1} className={cn(labelClassName, 'ml-4')}>
                        {t('В ДОРОГЕ')}
                      </Text>
                      <NumberField
                        id="travel"
                        next="prep"
                        accessibilityLabel={t('Время в дороге в минутах')}
                        className={inputFrameClassName}
                        maxLength={3}
                        onChangeText={(value) => {
                          setTravelTime(value.replace(/\D/g, ''));
                          setError('');
                        }}
                        placeholder="30"
                        suffix={t('мин')}
                        value={travelTime}
                      />
                    </View>

                    <View className="flex-1 gap-[7px]">
                      <Text adjustsFontSizeToFit numberOfLines={1} className={cn(labelClassName, 'ml-4')}>
                        {t('НА СБОРЫ')}
                      </Text>
                      <NumberField
                        id="prep"
                        accessibilityLabel={t('Время на сборы в минутах')}
                        className={inputFrameClassName}
                        maxLength={3}
                        onChangeText={(value) => {
                          setPreparationTime(value.replace(/\D/g, ''));
                          setError('');
                        }}
                        placeholder="30"
                        suffix={t('мин')}
                        value={preparationTime}
                      />
                    </View>
                  </>
                )}
              </View>

              {arrivalTimeError ? (
                <Text
                  accessibilityRole="alert"
                  className={cn(APP_TEXT.small, '-mt-1 text-wine-dark')}
                >
                  {arrivalTimeError}
                </Text>
              ) : null}

              <DateSelector
                choice={dateChoice}
                customDay={customDay}
                isCompact={isShortFormScreen}
                onChoiceChange={selectDateChoice}
                onCustomDayChange={(value) => {
                  setFixedDate(undefined);
                  setCustomDay(value.replace(/\D/g, ''));
                  setError('');
                }}
                resolvedMonth={resolvedMonth}
              />

              {!isReminder && (
                <GroupPicker
                  groups={groups}
                  isCompact={isShortFormScreen}
                  onChange={setGroupId}
                  value={groupId}
                />
              )}

              {error ? (
                <Text
                  accessibilityRole="alert"
                  className={cn(APP_TEXT.small, '-mt-2 text-wine-dark')}
                >
                  {error}
                </Text>
              ) : null}
            </View>

            <View
              className={cn('mt-auto pt-7', isShortFormScreen && 'pt-[18px]')}
            >
              <Pressable
                accessibilityLabel={
                  event
                    ? t('Сохранить')
                    : isReminder
                      ? t('Добавить напоминание')
                      : t('Добавить встречу')
                }
                accessibilityRole="button"
                className="h-[58px] items-center justify-center rounded-[20px] bg-action"
                onPress={handleSubmit}
              >
                <Text className={cn(FORM_LABEL_TEXT, 'text-on-action')}>
                  {event ? t('Сохранить') : t('Добавить')}
                </Text>
              </Pressable>

              {event && onDelete ? (
                <Pressable
                  accessibilityLabel={
                    isReminder ? t('Удалить напоминание') : t('Удалить встречу')
                  }
                  accessibilityRole="button"
                  className="mt-3 h-14 items-center justify-center rounded-[20px] border-2 border-wine-dark active:bg-[rgba(157,23,77,0.08)]"
                  onPress={handleDeletePress}
                >
                  <Text className={cn(FORM_LABEL_TEXT, 'text-wine-dark')}>
                    {isReminder ? t('Удалить напоминание') : t('Удалить встречу')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </KeypadDismissArea>
        </ScrollView>
      </KeyboardAvoidingView>
      <TemplatePickerModal
        onClose={() => setIsTemplatePickerVisible(false)}
        onSelect={handleTemplateSelect}
        templates={templates}
        visible={isTemplatePickerVisible}
      />
      <DeleteConfirmationModal
        description={
          isReminder
            ? t('Напоминание будет удалено.')
            : t('Встреча исчезнет с главного экрана. Это действие нельзя отменить.')
        }
        onCancel={() => setIsDeleteConfirmationVisible(false)}
        onConfirm={() => {
          setIsDeleteConfirmationVisible(false);
          onDelete?.();
        }}
        visible={isDeleteConfirmationVisible}
      />
    </KeypadHost>
  );
}
