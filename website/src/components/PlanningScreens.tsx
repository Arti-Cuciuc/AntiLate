import { useState } from 'react';
import { PREVIEW_TEXT } from '../lib/app-design';
import { clockTime } from '../lib/demo-route';
import { PreviewHeader } from './PreviewScreens';
import { Wordmark } from './Wordmark';
import { t } from '../lib/i18n.ts';

// DOM adaptations of the app's alarm, buffer and calendar screens.
const ALARMS = {
  preparation: { heading: t('Пора собираться'), accent: 'var(--preview-wine)', label: t('До выхода'), value: '20:00' },
  midpoint: { heading: t('Сборы продолжаются'), accent: '#F59E0B', label: t('До выхода'), value: '10:00' },
  departure: { heading: t('Пора выходить'), accent: '#EF4444', label: t('Статус'), value: t('Сейчас') },
};
export type AlarmStage = keyof typeof ALARMS;

export function AlarmPreview({ stage, minutesLeft, onStage, onLeft }: { stage: AlarmStage; minutesLeft: number; onStage: (stage: AlarmStage) => void; onLeft: () => void }) {
  const alarm = ALARMS[stage];
  return <section className="preview-page preview-alarm" aria-label={t('Пример полноэкранного сигнала')}>
    <div className="preview-alarm-brand" style={PREVIEW_TEXT.large}><Wordmark /><i style={{ background: alarm.accent }} /></div>
    <div className="preview-alarm-body" key={stage} aria-live="polite">
      <h3 style={PREVIEW_TEXT.large}>{alarm.heading}</h3>
      <div className="preview-alarm-card">
        <div className="preview-event-top">
          <div className="preview-event-copy"><strong style={PREVIEW_TEXT.large}>{t('Встреча за кофе')}</strong><p style={PREVIEW_TEXT.small}>{t('Взять с собой хорошее настроение')}</p></div>
          <div className="preview-event-date"><strong style={PREVIEW_TEXT.large}>09:15</strong><p style={PREVIEW_TEXT.small}>{t('сегодня')}</p></div>
        </div>
        <div className="preview-alarm-divider" />
        <div className="preview-event-bottom" style={PREVIEW_TEXT.medium}>
          <span>{alarm.label} <b style={PREVIEW_TEXT.mediumStrong}>{stage === 'preparation' && minutesLeft > 0 ? `${minutesLeft}:00` : alarm.value}</b></span>
          <span>{t('Выход')} <b style={PREVIEW_TEXT.mediumStrong}>08:55</b></span>
        </div>
      </div>
    </div>
    <div className="preview-alarm-actions" style={PREVIEW_TEXT.mediumStrong}>
      <button className="primary" onClick={() => stage === 'departure' ? onLeft() : onStage('departure')}>{stage === 'departure' ? t('Я вышел') : t('ОК')}</button>
      {stage === 'preparation' && <button onClick={() => onStage('midpoint')}>{t('Напомнить чуть позже')}</button>}
    </div>
  </section>;
}

const BUFFER_OPTIONS = [0, 5, 10, 15];
const EXAMPLE = { arrival: 555, travel: 20, preparation: 20 };

export function BufferPreview({ onBack }: { onBack: () => void }) {
  const [buffer, setBuffer] = useState(10);
  const exit = EXAMPLE.arrival - EXAMPLE.travel - buffer;
  const steps = [[t('Сборы'), exit - EXAMPLE.preparation], [t('Выход'), exit], [t('Встреча'), EXAMPLE.arrival]] as const;
  return <section className="preview-page" aria-label={t('Пример настройки запаса времени')}>
    <PreviewHeader title={t('Запас времени')} onBack={onBack} backLabel={t('Вернуться к настройкам примера')} />
    <p className="preview-buffer-text" style={PREVIEW_TEXT.medium}>{t('Сборы и выход начнутся раньше на это время. Время самой встречи не изменится.')}</p>
    <div className="preview-buffer-options" role="group" aria-label={t('Запас времени')} style={PREVIEW_TEXT.mediumStrong}>
      {BUFFER_OPTIONS.map(minutes => <button key={minutes} aria-pressed={minutes === buffer} aria-label={minutes ? t('{minutes} минут', { minutes }) : t('Без запаса')} onClick={() => setBuffer(minutes)}>{minutes ? t('{minutes} мин', { minutes }) : t('Нет')}</button>)}
    </div>
    <div className="preview-buffer-example" aria-live="polite">
      <p style={PREVIEW_TEXT.medium}>{t('Пример: дорога {travel} мин, сборы {prep} мин', { travel: EXAMPLE.travel, prep: EXAMPLE.preparation })}</p>
      <div>{steps.map(([name, minutes]) => <span key={name}><strong style={PREVIEW_TEXT.large}>{clockTime(minutes)}</strong><span style={PREVIEW_TEXT.medium}>{name}</span></span>)}</div>
    </div>
  </section>;
}

const FULL_DAY = { from: 7, to: 18 };
const MORNING = { from: 8, to: 14 };
const HOUR = 53;
const DAYS = [t('Вт 13'), t('Ср 14'), t('Чт 15')];
const CALENDAR = [
  { day: 0, place: t('Университет'), start: 570, end: 720, travel: 35, preparation: 20, color: '#0284C7' },
  { day: 0, place: t('Встреча команды'), start: 840, end: 930, travel: 30, preparation: 20, color: '#4F46E5' },
  { day: 1, place: t('Университет'), start: 570, end: 720, travel: 35, preparation: 20, color: '#0284C7' },
  { day: 1, place: t('Встреча за кофе'), start: 900, end: 975, travel: 20, preparation: 20, color: '#9F1239' },
  { day: 2, place: t('Офис'), start: 600, end: 840, travel: 30, preparation: 20, color: '#4F46E5' },
  { day: 2, place: 'Gym One', start: 960, end: 1050, travel: 15, preparation: 15, color: '#9F1239' },
];

/** `morning` shows a part of the day that fits into the page without being cut. */
export function CalendarPreview({ onBack, morning = false }: { onBack: () => void; morning?: boolean }) {
  const range = morning ? MORNING : FULL_DAY;
  const top = (minutes: number) => (minutes / 60 - range.from) * HOUR;
  const [selected, setSelected] = useState(0);
  const hours = Array.from({ length: range.to - range.from + 1 }, (_, index) => range.from + index);
  return <section className="preview-page preview-calendar" aria-label={t('Пример календаря')}>
    <PreviewHeader title={t('Календарь')} onBack={onBack} />
    <div className="preview-calendar-range" style={PREVIEW_TEXT.mediumStrong}><span aria-hidden="true">‹</span><span>{t('13–15 октября ▾')}</span><span aria-hidden="true">›</span></div>
    <div className="preview-calendar-days" role="group" aria-label={t('День в примере')}>{DAYS.map((day, index) => <button key={day} aria-pressed={index === selected} onClick={() => setSelected(index)} style={PREVIEW_TEXT.mediumStrong}>{day}</button>)}</div>
    <div className="preview-calendar-grid" style={morning ? { flex: 'none', height: top(range.to * 60) + 10 } : undefined}>
      {hours.map(hour => <div className="preview-calendar-hour" key={hour} style={{ top: top(hour * 60) }}><span style={PREVIEW_TEXT.small}>{clockTime(hour * 60)}</span></div>)}
      <div className="preview-calendar-columns">{DAYS.map((day, index) => <div key={day} className={index === selected ? 'selected' : ''}>
        {CALENDAR.filter(item => item.day === index && item.end <= range.to * 60).map(item => {
          const exit = item.start - item.travel;
          return <div key={item.start}>
            <i className="preview-calendar-lead" style={{ top: top(exit - item.preparation), height: top(exit) - top(exit - item.preparation), background: item.color, opacity: .35 }} />
            <i className="preview-calendar-lead" style={{ top: top(exit), height: top(item.start) - top(exit), background: item.color, opacity: .8 }} />
            <article style={{ top: top(item.start) + 1, height: top(item.end) - top(item.start) - 3, background: `color-mix(in srgb, ${item.color} 18%, var(--preview-canvas))` }}>
              <i style={{ background: item.color }} /><strong style={PREVIEW_TEXT.mediumStrong}>{item.place}</strong><span style={PREVIEW_TEXT.small}>{clockTime(item.start)} – {clockTime(item.end)}</span>
            </article>
          </div>;
        })}
      </div>)}</div>
    </div>
  </section>;
}

export function BackupPreview({ onBack }: { onBack: () => void }) {
  const [saved, setSaved] = useState(false);
  return <section className="preview-page" aria-label={t('Пример резервной копии')}>
    <PreviewHeader title={t('Резервная копия')} onBack={onBack} backLabel={t('Вернуться к настройкам примера')} />
    <p className="preview-buffer-text" style={PREVIEW_TEXT.medium}>{t('Сохраните файл в облако или отправьте себе. С ним встречи вернутся на новый телефон или после переустановки.')}</p>
    <div className="preview-backup-card" aria-live="polite">
      <p style={PREVIEW_TEXT.medium}>{t('Сейчас в AntiLate')}</p>
      <strong style={PREVIEW_TEXT.mediumStrong}>{t('8 встреч · 2 напоминания · 3 шаблона · 3 группы')}</strong>
      <p style={PREVIEW_TEXT.medium}>{t('Последняя копия: {date}', { date: saved ? t('13 октября') : t('12 октября') })}</p>
    </div>
    <div className="preview-backup-actions" style={PREVIEW_TEXT.mediumStrong}>
      <button className="primary" onClick={() => setSaved(true)}>{t('Сохранить копию')}</button>
      <span>{t('Восстановить из файла')}</span>
    </div>
    {saved && <p className="preview-backup-saved" role="status" style={PREVIEW_TEXT.medium}>{t('Копия сохранена.')}</p>}
  </section>;
}
