import type { ReactNode } from 'react';
import type { demoRoute } from '../lib/demo-route';
import { PREVIEW_TEXT, previewDesign } from '../lib/app-design';
import { t } from '../lib/i18n';
import { useSiteTheme } from './SiteThemeProvider';

const STEP_NAMES = [t('Сборы'), t('Выход'), t('На месте')];

/** The main card of the app: CountdownCard.tsx. */
export function CountdownPreview({ place, route, children }: { place: string; route: ReturnType<typeof demoRoute>; children?: ReactNode }) {
  return <div className="preview-countdown">
    <div className="preview-countdown-top">
      <strong style={PREVIEW_TEXT.large}>{place}</strong>
      <span className="preview-mood" style={PREVIEW_TEXT.medium}><i style={{ backgroundColor: route.color }} />{route.label}</span>
    </div>
    <div className="preview-route" data-stage={route.stage}>
      {route.times.map((time, index) => <div key={STEP_NAMES[index]} className={index === route.stage ? 'current' : index < route.stage ? 'passed' : ''}><i /><strong>{time}</strong><span style={PREVIEW_TEXT.medium}>{STEP_NAMES[index]}</span></div>)}
    </div>
    {children}
  </div>;
}

/** The same card on its own, outside the phone. */
export function RouteCard({ place, route }: { place: string; route: ReturnType<typeof demoRoute> }) {
  const { theme } = useSiteTheme();
  return <div className="app-inline route-card" style={previewDesign(theme === 'dark').variables}>
    <CountdownPreview place={place} route={route} />
  </div>;
}
