import { useEffect, useRef, useState } from 'react';
import { AppPreview } from '../components/AppPreview';
import { useNarrow } from '../hooks/use-narrow';
import { DownloadButton, DownloadStatus } from '../components/DownloadProvider';

// One morning: on a computer one phone stays and scrolling moves its clock.
// On a phone every moment carries its own card from the app.
const MOMENTS = [
  { time: '08:20', title: 'Можно не спешить', text: 'Встреча в 09:15. До сборов ещё 15 минут.' },
  { time: '08:35', title: 'Пора собираться', text: 'Сигнал открывается на весь экран, даже поверх другого приложения. Ответьте одной кнопкой и вернётесь туда, где были.' },
  { time: '08:55', title: 'Пора выходить', text: 'Нажмите «Я вышел», и AntiLate покажет, успеваете ли вы. Вышли раньше — отметьте это на главном экране, и сигналы отключатся.' },
  { time: '09:15', title: 'Вы на месте', text: 'Вовремя и без спешки. AntiLate уже считает время до следующей встречи.' },
];

export function Morning() {
  const narrow = useNarrow();
  const [active, setActive] = useState(0);
  const steps = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const line = window.innerHeight * .62;
      const reached = steps.current.slice(1).filter(step => step !== null && step.getBoundingClientRect().top < line);
      setActive(reached.length);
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
      <time>{time}</time>
      <h2>{title}</h2>
      <p>{text}</p>
      {narrow && <AppPreview inline moment={index} ringing={index === active} onAnswer={showDeparture} />}
    </article>;
  };

  return <section className="morning page-container" aria-labelledby="hero-title">
    <div className="hero-copy">
      <div className="hero-main">
        <h1 id="hero-title">Вовремя.<br />Без суеты.</h1>
        <p className="hero-description">AntiLate считает, когда начать собираться и когда выйти, и не даёт об этом забыть.</p>
        <DownloadButton />
        <p className="hero-note">Для Android, без регистрации</p>
        <DownloadStatus />
      </div>
      {moment(0)}
    </div>
    {!narrow && <div className="morning-phone"><AppPreview moment={active} onAnswer={showDeparture} /></div>}
    <div className="morning-steps">{[1, 2, 3].map(index => <div className="moment-slot" key={index}>{moment(index)}</div>)}</div>
  </section>;
}
