export function clockTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function duration(minutes: number) {
  return minutes < 60 ? `${minutes} мин` : `${Math.floor(minutes / 60)} ч ${minutes % 60} мин`;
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
      label: spare < 0 ? `В пути · опоздание ${-spare} мин` : spare ? `В пути · запас ${spare} мин` : 'В пути · вовремя',
      color: spare < 0 ? '#EF4444' : '#22C55E',
    };
  }
  const stage = now < preparation ? 0 : now < exit ? 1 : 2;
  return {
    stage, canLeave, times: [preparation, exit, route.arrival].map(clockTime),
    label: stage === 2 ? 'Пора выходить' : `${duration((stage ? exit : preparation) - now)} до ${stage ? 'выхода' : 'сборов'}`,
    color: ['#22C55E', '#FACC15', '#EF4444'][stage],
  };
}
