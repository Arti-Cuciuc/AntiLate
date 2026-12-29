import { useEffect, useRef, useState } from 'react';
import { AppPreview } from '../components/AppPreview';
import { useNarrow } from '../hooks/use-narrow';
import { clockTime } from '../lib/demo-route';
import { DownloadButton, DownloadStatus } from '../components/DownloadProvider';
import { t } from '../lib/i18n.ts';

// One morning: on a computer one phone stays and scrolling moves its clock.
// On a phone every moment carries its own card from the app.
const MOMENTS = [
  { time: '08:20', title: t('Можно не спешить'), text: t('Встреча в 09:15. До сборов ещё 15 минут.') },
  { time: '08:35', title: t('Пора собираться'), text: t('Сигнал открывается на весь экран, даже поверх другого приложения. Ответьте одной кнопкой и вернётесь туда, где были.') },
  { time: '08:55', title: t('Пора выходить'), text: t('Нажмите «Я вышел», и AntiLate покажет, успеваете ли вы. Вышли раньше — отметьте это на главном экране, и сигналы отключатся.') },
  { time: '09:15', title: t('Вы на месте'), text: t('Вовремя и без спешки. AntiLate уже считает время до следующей встречи.') },
];

const MINUTES = [500, 515, 535, 555];

export function Morning() {
  const narrow = useNarrow();
  const [active, setActive] = useState(0);
  const [clock, setClock] = useState(MINUTES[0]);
  const steps = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const line = window.innerHeight * .62;
      const reached = steps.current.slice(1).filter(step => step !== null && step.getBoundingClientRect().top < line);
      const index = reached.length;
      setActive(index);
      // Between two moments the clock runs with the scroll, and the rail fills up to it.
      const from = steps.current[index]?.getBoundingClientRect().top;
      const to = steps.current[index + 1]?.getBoundingClientRect().top;
      const progress = from === undefined || to === undefined ? 0 : Math.min(1, Math.max(0, (line - from) / (to - from)));
      steps.current.forEach((step, i) => step?.style.setProperty('--progress', String(i < index ? 1 : i === index ? progress : 0)));
      setClock(Math.floor(MINUTES[index] + progress * ((MINUTES[index + 1] ?? MINUTES[index]) - MINUTES[index])));
    };
    const schedule = () => { frame ||= requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); };
  }, []);

  const showDeparture = () => steps.current[2]?.scrollIntoView();

  const moment = (index: number) => {
    const { time, title, text } = MOMENTS[index];
    return <article ref={element => { steps.current[index] = element; }} className={'moment ' + (index === active ? 'current' : index < active ? 'passed' : '')}>
      <i className="moment-node" aria-hidden="true" />
      {!narrow && index === active && index < 3 && <span className="moment-now" aria-hidden="true">{clockTime(clock)}</span>}
      <time>{time}</time>
      <h2>{title}</h2>
      <p>{text}</p>
      {narrow && <AppPreview inline moment={index} ringing={index === active} onAnswer={showDeparture} />}
    </article>;
  };

  return <section className="morning page-container" aria-labelledby="hero-title">
    <div className="hero-copy">
      <div className="hero-main">
        <h1 id="hero-title">{t('Вовремя.')}<br />{t('Без суеты.')}</h1>
        <p className="hero-description">{t('AntiLate считает, когда начать собираться и когда выйти, и не даёт об этом забыть.')}</p>
        <DownloadButton />
        <p className="hero-note">{t('Для Android, без регистрации')}</p>
        <DownloadStatus />
      </div>
      {moment(0)}
    </div>
    {!narrow && <div className="morning-phone"><AppPreview moment={active} clock={clock} onAnswer={showDeparture} /></div>}
    <div className="morning-steps">{[1, 2, 3].map(index => <div className="moment-slot" key={index}>{moment(index)}</div>)}</div>
  </section>;
}
