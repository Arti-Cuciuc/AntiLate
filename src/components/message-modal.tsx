import { useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APP_TEXT } from '../constants/typography';
import { t } from '../i18n/translate';
import { cn } from '../utils/cn';
import { MotionModal } from './motion/motion-modal';
import { MotionPressable } from './motion/motion-pressable';

type MessageAction = {
  text: string;
  style?: 'cancel';
  onPress?: () => void;
};
type Message = { title: string; body: string; actions: MessageAction[] };

let present: ((message: Message) => void) | null = null;

/** Takes the same arguments as Alert.alert but opens a card in the app's style. */
export function showMessage(
  title: string,
  body: string,
  actions: MessageAction[] = [{ text: t('ОК') }],
) {
  if (present) present({ title, body, actions });
  else Alert.alert(title, body, actions);
}

export function MessageHost() {
  const insets = useSafeAreaInsets();
  const [queue, setQueue] = useState<Message[]>([]);
  const last = useRef<Message | null>(null);
  const current = queue[0];
  // Keep the text while the card fades out.
  if (current) last.current = current;
  const shown = current ?? last.current;

  useEffect(() => {
    const add = (message: Message) => setQueue((items) => [...items, message]);
    present = add;
    return () => {
      if (present === add) present = null;
    };
  }, []);

  const close = (action?: MessageAction) => {
    if (!current) return;
    setQueue((items) => items.slice(1));
    action?.onPress?.();
  };
  const dismiss = () =>
    close(current?.actions.find((action) => action.style === 'cancel'));

  return (
    <MotionModal
      onRequestClose={dismiss}
      statusBarTranslucent
      transparent
      visible={Boolean(current)}
    >
      <View className="flex-1 justify-end bg-overlay px-[18px]">
        <MotionPressable
          accessibilityLabel={t('Закрыть')}
          className="absolute inset-0"
          onPress={dismiss}
        />
        <View
          accessibilityViewIsModal
          className="w-full max-w-[560px] self-center rounded-[24px] bg-sheet p-[18px]"
          style={{ marginBottom: Math.max(insets.bottom + 18, 30) }}
        >
          <Text className={cn(APP_TEXT.large, 'text-ink')}>{shown?.title}</Text>
          <Text className={cn(APP_TEXT.medium, 'mt-2 text-muted')}>
            {shown?.body}
          </Text>
          <View className="mt-5 flex-row gap-2">
            {shown?.actions.map((action) => {
              const quiet = action.style === 'cancel';
              return (
                <MotionPressable
                  accessibilityRole="button"
                  className={cn(
                    'h-[52px] flex-1 items-center justify-center rounded-[18px]',
                    quiet ? 'border border-outline' : 'bg-action',
                  )}
                  key={action.text}
                  onPress={() => close(action)}
                >
                  <Text
                    className={cn(
                      APP_TEXT.mediumStrong,
                      quiet ? 'text-ink' : 'text-on-action',
                    )}
                  >
                    {action.text}
                  </Text>
                </MotionPressable>
              );
            })}
          </View>
        </View>
      </View>
    </MotionModal>
  );
}
