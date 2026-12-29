import { t } from './i18n.ts';

export function clockTime(value: number) {
  const minutes = ((value % 1440) + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function duration(minutes: number) {
  return minutes < 60 ? t('{minutes} мин', { minutes }) : t('{hours} ч {minutes} мин', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}

/** The home-card states used by the demo; labels follow the app's routeStatus. */
export function demoRoute(route: { arrival: number; travel: number; preparation: number }, now: number, leftAt?: number) {
  const exit = route.arrival - route.travel;
  const preparation = exit - route.preparation;
  // The app offers «Я вышел» from an hour before preparation.
  const canLeave = leftAt !== undefined || now >= preparation - 60;
  if (leftAt !== undefined) {
    const eta = leftAt + route.travel;
    const spare = route.arrival - eta;
    return {
      stage: 2, canLeave, times: [preparation, leftAt, eta].map(clockTime),
      label: spare < 0 ? t('В пути · опоздание {spare} мин', { spare: -spare }) : spare ? t('В пути · запас {spare} мин', { spare }) : t('В пути · вовремя'),
      color: spare < 0 ? '#EF4444' : '#22C55E',
    };
  }
  const stage = now < preparation ? 0 : now < exit ? 1 : 2;
  return {
    stage, canLeave, times: [preparation, exit, route.arrival].map(clockTime),
    label: stage === 2 ? t('Пора выходить') : t(stage ? '{time} до выхода' : '{time} до сборов', { time: duration((stage ? exit : preparation) - now) }),
    color: ['#22C55E', '#FACC15', '#EF4444'][stage],
  };
}
