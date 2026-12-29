import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { resolveTheme, type ThemePreference } from '../../../src/constants/theme';
import { PREVIEW_SCREEN, PREVIEW_TEXT, previewDesign } from '../lib/app-design';
import { Wordmark } from './Wordmark';
import { CalendarIcon, SettingsIcon } from './Icons';
import { CountdownPreview } from './RouteCard';
import { clockTime, demoRoute } from '../lib/demo-route';
import { AlarmPreview, BackupPreview, BufferPreview, CalendarPreview, type AlarmStage } from './PlanningScreens';
import { NewEventPreview, SettingsPreview } from './PreviewScreens';
import { AppearancePreview, GroupsPreview, TemplatesPreview } from './FeatureScreens';
import { useSiteTheme } from './SiteThemeProvider';
import { t } from '../lib/i18n.ts';

export type PreviewScreen = 'home' | 'settings' | 'new' | 'groups' | 'templates' | 'appearance' | 'alarm' | 'buffer' | 'calendar' | 'backup';
const MIDPOINT_CLOCK = '08:45';
const DEPARTURE = 535;
// What the phone shows at 08:20, 08:35, 08:55 and 09:15.
const MOMENTS: { screen: PreviewScreen; now: number; alarm: AlarmStage }[] = [
  { screen: 'home', now: 500, alarm: 'preparation' },
  { screen: 'alarm', now: 515, alarm: 'preparation' },
  { screen: 'alarm', now: 535, alarm: 'departure' },
  { screen: 'home', now: 555, alarm: 'preparation' },
];

type DemoEvent = {
  id: string; group: string; place: string; comment: string;
  time: string; leave: string; travel: number; color: string;
};

function EventPreview({ event, dark }: { event: DemoEvent; dark: boolean }) {
  const appearance = previewDesign(dark).event(event.color);
  const style = {
    backgroundColor: appearance.backgroundColor,
    borderColor: appearance.borderColor,
    color: appearance.textColor,
    '--event-border': appearance.borderColor,
  } as CSSProperties;
  // DOM adaptation of EventCard.tsx: same structure, dimensions and text styles.
  return <article className="preview-event" style={style}>
    <div className="preview-event-top">
      <div className="preview-event-copy">
        <h3 style={PREVIEW_TEXT.large}>{event.place}</h3>
        <p style={PREVIEW_TEXT.small}>{event.comment}</p>
      </div>
      <div className="preview-event-date">
        <strong style={PREVIEW_TEXT.large}>{event.time}</strong>
        <p style={PREVIEW_TEXT.small}>{t('сегодня')}</p>
      </div>
    </div>
    <div className="preview-event-divider" />
    <div className="preview-event-bottom" style={PREVIEW_TEXT.medium}>
      <span>{t('Выход')} <b style={PREVIEW_TEXT.mediumStrong}>{event.leave}</b></span>
      <span>{t('В дороге')} <b style={PREVIEW_TEXT.mediumStrong}>{t('{minutes} мин', { minutes: event.travel })}</b></span>
    </div>
  </article>;
}

const EVENTS: (DemoEvent & { arrival: number })[] = [
  { id: 'personal', group: t('Личное'), place: t('Встреча за кофе'), comment: t('Взять с собой хорошее настроение'), time: '09:15', arrival: 555, leave: '08:55', travel: 20, color: '#9F1239' },
  { id: 'work', group: t('Работа'), place: t('Встреча команды'), comment: t('Обсудить новый проект'), time: '14:00', arrival: 840, leave: '13:30', travel: 30, color: '#4F46E5' },
];
const CHIPS = [t('Все'), t('Личное'), t('Работа')];

export function AppPreview({ initialScreen = 'home', moment, clock, onAnswer, inline = false, ringing = true }: {
  initialScreen?: PreviewScreen;
  /** Index of the morning moment chosen by the page; the visitor can still explore the phone. */
  moment?: number;
  /** Minutes that run while the page scrolls between two moments. */
  clock?: number;
  onAnswer?: () => void;
  /** Only the part of the screen that matters here, without the phone. */
  inline?: boolean;
  ringing?: boolean;
}) {
  const [group, setGroup] = useState(t('Все'));
  const [screen, setScreen] = useState<PreviewScreen>(initialScreen);
  const [now, setNow] = useState(MOMENTS[0].now);
  const [leftAt, setLeftAt] = useState<number>();
  const [alarm, setAlarm] = useState<AlarmStage>('preparation');
  const [appearance, setAppearance] = useState<ThemePreference>('system');
  const [scale, setScale] = useState(1);
  const frame = useRef<HTMLDivElement>(null);
  const { theme: siteTheme } = useSiteTheme();
  const dark = resolveTheme(appearance, siteTheme) === 'dark';
  const design = previewDesign(dark);
  const events = EVENTS.filter(event => event.arrival > now);
  const next = events[0];
  const route = demoRoute({ arrival: next.arrival, travel: next.travel, preparation: 20 }, now, leftAt);
  const visible = group === t('Все') ? events : events.filter(event => event.group === group);

  useLayoutEffect(() => {
    if (moment === undefined) return;
    const state = MOMENTS[moment];
    setScreen(state.screen);
    setNow(state.now);
    setAlarm(state.alarm);
    setLeftAt(undefined);
    setGroup(t('Все'));
  }, [moment]);

  // After «Я вышел» the card shows the visitor's own route until the next moment.
  useLayoutEffect(() => {
    if (clock !== undefined && leftAt === undefined) setNow(clock);
  }, [clock, leftAt]);

  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return;
    const resize = () => setScale(element.clientWidth / PREVIEW_SCREEN.width);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function returnHome() {
    setGroup(t('Все'));
  }

  const countdown = <CountdownPreview place={next.place} route={route}>
    {route.canLeave && <button className={'preview-leave ' + (leftAt === undefined ? '' : 'left')} style={PREVIEW_TEXT.mediumStrong} onClick={() => setLeftAt(leftAt === undefined ? now : undefined)}>{leftAt === undefined ? t('Я вышел') : t('Ещё не вышел')}</button>}
  </CountdownPreview>;
  const alarmScreen = <AlarmPreview stage={alarm} minutesLeft={DEPARTURE - now} onStage={stage => {
    if (stage === 'departure') onAnswer?.();
    // Inline cards show one moment each, so the answer only leads to the next card.
    if (stage !== 'departure' || !inline) setAlarm(stage);
  }} onLeft={() => { setNow(DEPARTURE); setLeftAt(DEPARTURE); setScreen('home'); }} />;

  if (inline) return <div className={'app-inline ' + (ringing && screen === 'alarm' ? 'ringing-' + alarm : '')} style={design.variables}>{
    screen === 'alarm' ? alarmScreen
      : screen === 'new' ? <NewEventPreview onBack={() => {}} />
      : screen === 'buffer' ? <BufferPreview onBack={() => {}} />
      : screen === 'calendar' ? <CalendarPreview morning onBack={() => {}} />
      : screen === 'templates' ? <TemplatesPreview onBack={() => {}} />
      : screen === 'backup' ? <BackupPreview onBack={() => {}} />
      : countdown
  }</div>;

  return <div className={'app-preview ' + (dark ? 'app-preview-dark ' : '') + (screen === 'alarm' ? 'ringing-' + alarm : '')} style={design.variables}>
    <div className="preview-scale-space" ref={frame}>
      <div className="preview-scene" style={{ transform: 'scale(' + scale + ')' }}>
        <div className="preview-status" aria-hidden="true"><span>{screen === 'alarm' && alarm === 'midpoint' ? MIDPOINT_CLOCK : clockTime(now)}</span><span className="flex items-center gap-2"><svg width="15" height="14" viewBox="0 0 15 14" fill="currentColor"><path d="M0 11h3v3H0zm4-3h3v6H4zm4-4h3v10H8zm4-4h3v14h-3z" /></svg><span className="battery" /></span></div>
        <div className="preview-screen-transition" key={screen}>
        {screen === 'home' ? <><div className="preview-nav">
          <button className="preview-settings" aria-label={t('Открыть настройки примера')} onClick={() => setScreen('settings')}><SettingsIcon size={25} strokeWidth={2.4} /></button>
          <button className="preview-brand" onClick={returnHome} style={PREVIEW_TEXT.large} aria-label={t('В начало примера')}><Wordmark /></button>
          <button className="preview-plus" onClick={() => setScreen('new')} aria-label={t('Добавить новую встречу в примере')}>+</button>
        </div>
        <div className="preview-scroll" role="region" aria-label={t('Пример главного экрана AntiLate')}>
          <div className="preview-content">
            {countdown}
            <div className="preview-filters" aria-label={t('Пример фильтрации встреч')}>
              {CHIPS.map(chip => <button key={chip} onClick={() => setGroup(chip)} aria-pressed={group === chip} className={group === chip ? 'selected' : ''}>
                {chip !== t('Все') && <i className={'chip-dot ' + (chip === t('Работа') ? 'chip-dot-work' : '')} />}
                <span style={group === chip ? PREVIEW_TEXT.mediumStrong : PREVIEW_TEXT.medium}>{chip}</span>
                <span className="preview-filter-count" style={PREVIEW_TEXT.small}>{chip === t('Все') ? events.length : events.filter(event => event.group === chip).length}</span>
              </button>)}
            </div>
            <div className="preview-event-list" key={group}>{visible.map(event => <EventPreview key={event.id} event={event} dark={dark} />)}</div>
          </div>
        </div>
        <button className="preview-calendar-shortcut" onClick={() => setScreen('calendar')} aria-label={t('Открыть календарь примера')}><CalendarIcon /></button>
        </> : screen === 'settings'
          ? <SettingsPreview dark={dark} onOpen={setScreen} onBack={() => setScreen('home')} />
          : screen === 'new' ? <NewEventPreview onBack={() => setScreen('home')} />
          : screen === 'alarm' ? alarmScreen
          : screen === 'buffer' ? <BufferPreview onBack={() => setScreen('settings')} />
          : screen === 'backup' ? <BackupPreview onBack={() => setScreen('settings')} />
          : screen === 'calendar' ? <CalendarPreview onBack={() => setScreen('home')} />
          : screen === 'groups' ? <GroupsPreview onBack={() => setScreen('settings')} />
          : screen === 'templates' ? <TemplatesPreview onBack={() => setScreen('settings')} />
          : <AppearancePreview preference={appearance} onChange={setAppearance} onBack={() => setScreen('settings')} />}
        </div>
        <div className="preview-system-navigation" aria-hidden="true"><span className="home-indicator" /></div>
      </div>
    </div>
  </div>;
}
