import { useState } from 'react';
import { PREVIEW_TEXT } from '../lib/app-design';
import { clockTime } from '../lib/demo-route';
import { PreviewHeader } from './PreviewScreens';
import { Wordmark } from './Wordmark';

// DOM adaptations of the app's alarm, buffer and calendar screens.
const ALARMS = {
  preparation: { heading: 'Пора собираться', accent: 'var(--preview-wine)', label: 'До выхода', value: '20:00' },
  midpoint: { heading: 'Сборы продолжаются', accent: '#F59E0B', label: 'До выхода', value: '10:00' },
  departure: { heading: 'Пора выходить', accent: '#EF4444', label: 'Статус', value: 'Сейчас' },
};
export type AlarmStage = keyof typeof ALARMS;

export function AlarmPreview({ stage, onStage, onLeft }: { stage: AlarmStage; onStage: (stage: AlarmStage) => void; onLeft: () => void }) {
  const alarm = ALARMS[stage];
  return <section className="preview-page preview-alarm" aria-label="Пример полноэкранного сигнала">
    <div className="preview-alarm-brand" style={PREVIEW_TEXT.large}><Wordmark /><i style={{ background: alarm.accent }} /></div>
    <div className="preview-alarm-body" key={stage} aria-live="polite">
      <h3 style={PREVIEW_TEXT.large}>{alarm.heading}</h3>
      <div className="preview-alarm-card">
        <div className="preview-event-top">
          <div className="preview-event-copy"><strong style={PREVIEW_TEXT.large}>Встреча за кофе</strong><p style={PREVIEW_TEXT.small}>Взять с собой хорошее настроение</p></div>
          <div className="preview-event-date"><strong style={PREVIEW_TEXT.large}>09:15</strong><p style={PREVIEW_TEXT.small}>сегодня</p></div>
        </div>
        <div className="preview-alarm-divider" />
        <div className="preview-event-bottom" style={PREVIEW_TEXT.medium}>
          <span>{alarm.label} <b style={PREVIEW_TEXT.mediumStrong}>{alarm.value}</b></span>
          <span>Выход <b style={PREVIEW_TEXT.mediumStrong}>08:55</b></span>
        </div>
      </div>
    </div>
    <div className="preview-alarm-actions" style={PREVIEW_TEXT.mediumStrong}>
      <button className="primary" onClick={() => stage === 'departure' ? onLeft() : onStage('departure')}>{stage === 'departure' ? 'Я вышел' : 'ОК'}</button>
      {stage === 'preparation' && <button onClick={() => onStage('midpoint')}>Напомнить чуть позже</button>}
    </div>
  </section>;
}

const BUFFER_OPTIONS = [0, 5, 10, 15];
const EXAMPLE = { arrival: 555, travel: 20, preparation: 20 };

export function BufferPreview({ onBack }: { onBack: () => void }) {
  const [buffer, setBuffer] = useState(10);
  const exit = EXAMPLE.arrival - EXAMPLE.travel - buffer;
  const steps = [['Сборы', exit - EXAMPLE.preparation], ['Выход', exit], ['Встреча', EXAMPLE.arrival]] as const;
  return <section className="preview-page" aria-label="Пример настройки запаса времени">
    <PreviewHeader title="Запас времени" onBack={onBack} backLabel="Вернуться к настройкам примера" />
    <p className="preview-buffer-text" style={PREVIEW_TEXT.medium}>Сборы и выход начнутся раньше на это время. Время самой встречи не изменится.</p>
    <div className="preview-buffer-options" role="group" aria-label="Запас времени" style={PREVIEW_TEXT.mediumStrong}>
      {BUFFER_OPTIONS.map(minutes => <button key={minutes} aria-pressed={minutes === buffer} aria-label={minutes ? `${minutes} минут` : 'Без запаса'} onClick={() => setBuffer(minutes)}>{minutes ? `${minutes} мин` : 'Нет'}</button>)}
    </div>
    <div className="preview-buffer-example" aria-live="polite">
      <p style={PREVIEW_TEXT.medium}>Пример: дорога {EXAMPLE.travel} мин, сборы {EXAMPLE.preparation} мин</p>
      <div>{steps.map(([name, minutes]) => <span key={name}><strong style={PREVIEW_TEXT.large}>{clockTime(minutes)}</strong><span style={PREVIEW_TEXT.medium}>{name}</span></span>)}</div>
    </div>
  </section>;
}

const GRID = { from: 7, to: 18, hour: 53 };
const DAYS = ['Вт 13', 'Ср 14', 'Чт 15'];
const CALENDAR = [
  { day: 0, place: 'Университет', start: 570, end: 720, travel: 35, preparation: 20, color: '#0284C7' },
  { day: 0, place: 'Встреча команды', start: 840, end: 930, travel: 30, preparation: 20, color: '#4F46E5' },
  { day: 1, place: 'Университет', start: 570, end: 720, travel: 35, preparation: 20, color: '#0284C7' },
  { day: 1, place: 'Встреча за кофе', start: 900, end: 975, travel: 20, preparation: 20, color: '#9F1239' },
  { day: 2, place: 'Офис', start: 600, end: 840, travel: 30, preparation: 20, color: '#4F46E5' },
  { day: 2, place: 'Gym One', start: 960, end: 1050, travel: 15, preparation: 15, color: '#9F1239' },
];
const top = (minutes: number) => (minutes / 60 - GRID.from) * GRID.hour;

export function CalendarPreview({ onBack }: { onBack: () => void }) {
  const [selected, setSelected] = useState(0);
  const hours = Array.from({ length: GRID.to - GRID.from + 1 }, (_, index) => GRID.from + index);
  return <section className="preview-page preview-calendar" aria-label="Пример календаря">
    <PreviewHeader title="Календарь" onBack={onBack} />
    <div className="preview-calendar-range" style={PREVIEW_TEXT.mediumStrong}><span aria-hidden="true">‹</span><span>13–15 октября ▾</span><span aria-hidden="true">›</span></div>
    <div className="preview-calendar-days" role="group" aria-label="День в примере">{DAYS.map((day, index) => <button key={day} aria-pressed={index === selected} onClick={() => setSelected(index)} style={PREVIEW_TEXT.mediumStrong}>{day}</button>)}</div>
    <div className="preview-calendar-grid">
      {hours.map(hour => <div className="preview-calendar-hour" key={hour} style={{ top: top(hour * 60) }}><span style={PREVIEW_TEXT.small}>{clockTime(hour * 60)}</span></div>)}
      <div className="preview-calendar-columns">{DAYS.map((day, index) => <div key={day} className={index === selected ? 'selected' : ''}>
        {CALENDAR.filter(item => item.day === index).map(item => {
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
  return <section className="preview-page" aria-label="Пример резервной копии">
    <PreviewHeader title="Резервная копия" onBack={onBack} backLabel="Вернуться к настройкам примера" />
    <p className="preview-buffer-text" style={PREVIEW_TEXT.medium}>Сохраните файл в облако или отправьте себе. С ним встречи вернутся на новый телефон или после переустановки.</p>
    <div className="preview-backup-card" aria-live="polite">
      <p style={PREVIEW_TEXT.medium}>Сейчас в AntiLate</p>
      <strong style={PREVIEW_TEXT.mediumStrong}>8 встреч · 2 напоминания · 3 шаблона · 3 группы</strong>
      <p style={PREVIEW_TEXT.medium}>Последняя копия: {saved ? '13 октября' : '12 октября'}</p>
    </div>
    <div className="preview-backup-actions" style={PREVIEW_TEXT.mediumStrong}>
      <button className="primary" onClick={() => setSaved(true)}>Сохранить копию</button>
      <span>Восстановить из файла</span>
    </div>
    {saved && <p className="preview-backup-saved" role="status" style={PREVIEW_TEXT.medium}>Копия сохранена.</p>}
  </section>;
}
