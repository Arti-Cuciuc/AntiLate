import { useEffect, useState } from 'react';
import { RouteCard } from '../components/RouteCard';
import { clockTime, demoRoute } from '../lib/demo-route';
import { t } from '../lib/i18n';

export function minutesNow() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function useMinutesNow() {
  const [now, setNow] = useState(minutesNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(minutesNow()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Slider({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  return <label className="calc-field">
    <span>{label}</span>
    <output>{t('{minutes} мин', { minutes: value })}</output>
    <input type="range" min={5} max={max} step={5} value={value} style={{ '--fill': `${(value - 5) / (max - 5) * 100}%` } as React.CSSProperties}
      aria-valuetext={t('{minutes} минут', { minutes: value })} onChange={event => onChange(Number(event.target.value))} />
  </label>;
}

/** The visitor's own meeting: the app's main promise, before installing anything. */
export function Calculator() {
  const now = useMinutesNow();
  // A round hour that still leaves time to get ready.
  const [arrival, setArrival] = useState(() => (Math.ceil(now / 60) + 2) % 24 * 60);
  const [travel, setTravel] = useState(30);
  const [preparation, setPreparation] = useState(20);
  const start = arrival - travel - preparation;
  // A time that has already passed today means tomorrow.
  const route = demoRoute({ arrival: arrival <= now ? arrival + 1440 : arrival, travel, preparation }, now);

  return <section id="calculator" className="calculator page-container" aria-labelledby="calculator-title">
    <div>
      <h2 id="calculator-title">{t('А когда выходить вам?')}</h2>
      <div className="calc-fields">
        <label className="calc-field calc-time">
          <span>{t('Быть на месте')}</span>
          <input type="time" value={clockTime(arrival)} onChange={event => {
            const [hours, minutes] = event.target.value.split(':').map(Number);
            if (Number.isFinite(hours) && Number.isFinite(minutes)) setArrival(hours * 60 + minutes);
          }} />
        </label>
        <Slider label={t('Дорога')} value={travel} max={120} onChange={setTravel} />
        <Slider label={t('Сборы')} value={preparation} max={90} onChange={setPreparation} />
      </div>
    </div>
    <div className="calc-result">
      <p aria-live="polite">{t('Собирайтесь в')} <strong>{clockTime(start)}</strong><br />{t('Выходите в')} <strong>{clockTime(arrival - travel)}</strong></p>
      <RouteCard place={t('Ваша встреча')} route={route} />
      <p className="calc-note">{t('Приложение посчитает это само и вовремя подаст сигнал.')}</p>
    </div>
  </section>;
}
