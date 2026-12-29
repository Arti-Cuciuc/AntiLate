import { useState } from 'react';
import { pressKey, type KeypadKey } from '../../../src/utils/keypad';
import { formatTimeInput } from '../../../src/utils/time';
import { PREVIEW_TEXT } from '../lib/app-design';
import type { PreviewScreen } from './AppPreview';
import { language, t } from '../lib/i18n.ts';

export function PreviewHeader({ title, onBack, backLabel = t('Вернуться на главный экран примера') }: { title: string; onBack: () => void; backLabel?: string }) {
  return <header className="preview-page-header">
    <h3 style={PREVIEW_TEXT.large}>{title}</h3>
    <button className="preview-back" aria-label={backLabel} onClick={onBack}>←</button>
  </header>;
}

const SETTINGS: { title: string; detail: string; screen?: PreviewScreen }[] = [
  { title: t('Группы'), detail: t('3 из 8'), screen: 'groups' },
  { title: t('Шаблоны встреч'), detail: t('3 из 12'), screen: 'templates' },
  { title: t('Запас времени'), detail: t('10 мин'), screen: 'buffer' },
  { title: t('Резервная копия'), detail: t('12 октября'), screen: 'backup' },
  { title: t('Уведомления'), detail: t('Настроены') },
  { title: t('Тема'), detail: '', screen: 'appearance' },
  { title: t('Язык'), detail: language === 'en' ? 'English' : 'Русский' },
  { title: t('О приложении'), detail: '2.0.0' },
];

export function SettingsPreview({ onBack, onOpen, dark }: { onBack: () => void; onOpen: (screen: PreviewScreen) => void; dark: boolean }) {
  return <section className="preview-page" aria-label={t('Пример настроек')}>
    <PreviewHeader title={t('Настройки')} onBack={onBack} />
    <div className="preview-settings-list">{SETTINGS.map(({ title, detail, screen }) => <button className="preview-settings-row" key={title} disabled={!screen} onClick={() => screen && onOpen(screen)}>
      <strong style={PREVIEW_TEXT.mediumStrong}>{title}</strong><span style={PREVIEW_TEXT.medium}>{detail || (dark ? t('Тёмная') : t('Светлая'))}</span>{screen && <i aria-hidden="true">›</i>}
    </button>)}</div>
  </section>;
}

function Field({ label, example, value }: { label: string; example: string; value?: string }) {
  return <div className="preview-form-field">
    <span className="preview-field-label" style={PREVIEW_TEXT.mediumStrong}>{label}</span>
    <div className={'preview-input ' + (label === t('КОММЕНТАРИЙ') ? 'preview-input-comment' : '') + (value === undefined ? '' : ' filled')}>
      <span style={PREVIEW_TEXT.medium}>{value ?? example}</span>
    </div>
  </div>;
}

const PLACES = [
  { place: t('Университет'), travel: 35, preparation: 20, group: t('Учёба') },
  { place: 'Gym One', travel: 15, preparation: 15, group: t('Личное') },
  { place: t('Офис'), travel: 30, preparation: 20, group: t('Работа') },
];
const FORM_GROUPS = [[t('Без группы'), ''], [t('Учёба'), '#0284C7'], [t('Личное'), '#9F1239'], [t('Работа'), '#4F46E5']];

type TimeField = 'time' | 'travel' | 'prep';
const NEXT_FIELD: Partial<Record<TimeField, TimeField>> = { time: 'travel', travel: 'prep' };
const DIGITS: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

function NumberField({ label, example, value, minutes = false, active, fresh, onOpen }: { label: string; example: string; value: string; minutes?: boolean; active: boolean; fresh: boolean; onOpen: () => void }) {
  return <div className="preview-form-field">
    <span className="preview-field-label" style={PREVIEW_TEXT.mediumStrong}>{label}</span>
    <button className={'preview-input ' + (value ? 'filled' : '')} aria-label={label} aria-expanded={active} onClick={onOpen}>
      <span className={'preview-number' + (active ? ' active' : '') + (active && fresh && value ? ' fresh' : '')} style={PREVIEW_TEXT.large}>{value || (active ? '' : example)}</span>
      {minutes && <span style={PREVIEW_TEXT.small}>{t('мин')}</span>}
    </button>
  </div>;
}

/** The app's own number keypad: same keys and the same typing rules. */
function KeypadPreview({ last, onKey, onNext }: { last: boolean; onKey: (key: KeypadKey) => void; onNext: () => void }) {
  return <div className="preview-keypad" role="group" aria-label={t('Цифровая клавиатура')} style={PREVIEW_TEXT.large}>
    {DIGITS.map(key => <button key={key} onClick={() => onKey(key)}>{key}</button>)}
    <button className="quiet" aria-label={t('Стереть')} onClick={() => onKey('backspace')}>
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7 6-7ZM12 9.5l5 5M17 9.5l-5 5" /></svg>
    </button>
    <button onClick={() => onKey('0')}>0</button>
    <button className="primary" style={PREVIEW_TEXT.mediumStrong} onClick={onNext}>{last ? t('Готово') : t('Далее')}</button>
  </div>;
}

export function NewEventPreview({ onBack }: { onBack: () => void }) {
  const [selected, setSelected] = useState<(typeof PLACES)[number]>();
  const [values, setValues] = useState<Record<TimeField, string>>({ time: '', travel: '', prep: '' });
  const [editing, setEditing] = useState<{ field: TimeField; fresh: boolean }>();
  const group = selected?.group ?? t('Без группы');

  function choose(item: (typeof PLACES)[number]) {
    const next = item === selected ? undefined : item;
    setSelected(next);
    setValues(current => ({ ...current, travel: next ? String(next.travel) : '', prep: next ? String(next.preparation) : '' }));
  }
  function press(key: KeypadKey) {
    if (!editing) return;
    const { field, fresh } = editing;
    const text = pressKey(values[field], key, field === 'time' ? 5 : 3, fresh);
    setValues({ ...values, [field]: field === 'time' ? formatTimeInput(text, values.time) : text });
    setEditing({ field, fresh: false });
  }
  const number = (field: TimeField) => ({ value: values[field], active: editing?.field === field, fresh: Boolean(editing?.fresh), onOpen: () => setEditing({ field, fresh: true }) });
  return <section className="preview-page preview-form-page" aria-label={t('Новая встреча — демонстрация формы')}>
    <PreviewHeader title={t('Новая встреча')} onBack={onBack} />
    <div className="preview-form-fields">
      <div className="preview-place-field">
        <Field label={t('МЕСТО')} example={t('Например, Gym One')} value={selected?.place} />
        <div className="preview-places" role="group" aria-label={t('Подсказки мест')}>{PLACES.map(item => <button key={item.place} aria-pressed={item === selected} onClick={() => choose(item)}>
          <strong style={PREVIEW_TEXT.mediumStrong}>{item.place}</strong><span style={PREVIEW_TEXT.small}>{t('Дорога {travel} мин', { travel: item.travel })}</span>
        </button>)}</div>
      </div>
      <Field label={t('КОММЕНТАРИЙ')} example={t('Например, встреча с Максимом')} />
      <div className="preview-form-times">
        <NumberField label={t('БЫТЬ К')} example="14:30" {...number('time')} />
        <NumberField label={t('В ДОРОГЕ')} example="30" minutes {...number('travel')} />
        <NumberField label={t('НА СБОРЫ')} example="30" minutes {...number('prep')} />
      </div>
      <div className="preview-form-field"><span className="preview-field-label" style={PREVIEW_TEXT.mediumStrong}>{t('ДАТА')}</span>
        <div className="preview-choice-frame preview-date-choices" style={PREVIEW_TEXT.medium}>
          <span className="selected" style={PREVIEW_TEXT.mediumStrong}>{t('Сегодня')}</span><span>{t('Завтра')}</span><span>{t('Другой день')}</span>
        </div>
      </div>
      <div className="preview-form-field"><span className="preview-field-label" style={PREVIEW_TEXT.mediumStrong}>{t('ГРУППА')}</span>
        <div className="preview-choice-frame preview-group-choices" style={PREVIEW_TEXT.medium}>
          {FORM_GROUPS.map(([name, color]) => <span key={name} className={name === group ? 'selected' : ''} style={name === group ? PREVIEW_TEXT.mediumStrong : undefined}><i className={'chip-dot ' + (color ? '' : 'chip-dot-empty')} style={color ? { background: color } : undefined} />{name}</span>)}
        </div>
      </div>
    </div>
    <div className="preview-add-static" style={PREVIEW_TEXT.mediumStrong}>{t('Добавить')}</div>
    {editing && <KeypadPreview last={!NEXT_FIELD[editing.field]} onKey={press} onNext={() => { const field = NEXT_FIELD[editing.field]; setEditing(field && { field, fresh: true }); }} />}
  </section>;
}
