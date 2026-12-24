export function clockTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** The home-card states used by the demo; labels follow the app's routeStatus. */
export function demoRoute(route: { arrival: number; travel: number; preparation: number }, now: number, leftAt?: number) {
  const exit = route.arrival - route.travel;
  const preparation = exit - route.preparation;
  if (leftAt !== undefined) {
    const eta = leftAt + route.travel;
    const spare = route.arrival - eta;
    return {
      stage: 2, times: [preparation, leftAt, eta].map(clockTime),
      label: spare < 0 ? `В пути · опоздание ${-spare} мин` : spare ? `В пути · запас ${spare} мин` : 'В пути · вовремя',
      color: spare < 0 ? '#EF4444' : '#22C55E',
    };
  }
  const stage = now < preparation ? 0 : now < exit ? 1 : 2;
  return {
    stage, times: [preparation, exit, route.arrival].map(clockTime),
    label: stage === 2 ? 'Пора выходить' : `${(stage ? exit : preparation) - now} мин до ${stage ? 'выхода' : 'сборов'}`,
    color: ['#22C55E', '#FACC15', '#EF4444'][stage],
  };
}
