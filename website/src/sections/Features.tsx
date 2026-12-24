import { useEffect, useState } from 'react';
import { resolveTheme, type ThemePreference } from '../../../src/constants/theme';
import { AppPreview, type PreviewMode, type PreviewScreen } from '../components/AppPreview';
import { Arrow } from '../components/Icons';
import { useSiteTheme } from '../components/SiteThemeProvider';

const features: { id: PreviewMode; screen: PreviewScreen; label: string; title: string; description: string; note: string }[] = [
  { id: 'alarm', screen: 'alarm', label: 'Сигнал AntiLate', title: 'Сигнал на весь экран', description: 'Пора собираться, пора выходить — экран открывается сам, даже если вы сидите в другом приложении. Ответьте одной кнопкой и вернётесь туда, где были.', note: 'Нажмите на кнопки сигнала прямо в телефоне.' },
  { id: 'departure', screen: 'home', label: 'Главный экран', title: 'Кнопка «Я вышел»', description: 'Вышли раньше? Отметьте это на главном экране. Оставшиеся сигналы отключатся, а AntiLate покажет, с каким запасом вы едете.', note: 'Нажали случайно — «Ещё не вышел» вернёт сигналы.' },
  { id: 'places', screen: 'new', label: 'Новая встреча', title: 'Подсказки мест', description: 'Университет, зал, офис. Начните вводить место или выберите его из подсказок — дорога, сборы и группа заполнятся сами.', note: 'Подсказки берутся из ваших шаблонов и встреч за последние 30 дней.' },
  { id: 'buffer', screen: 'buffer', label: 'Настройки → Запас времени', title: 'Запас времени', description: 'Пробка, лифт, забытые ключи. Добавьте 5, 10 или 15 минут, и все сигналы придут раньше. Время самой встречи не изменится.', note: 'Включается один раз для всех встреч.' },
  { id: 'calendar', screen: 'calendar', label: 'Календарь', title: 'Календарь со сборами и дорогой', description: 'Смотрите от одного до семи дней сразу. Полоска над встречей показывает, когда начнутся сборы и сколько займёт дорога.', note: 'Встречу можно перетащить на другое время или день.' },
  { id: 'schedule', screen: 'templates', label: 'Настройки → Шаблоны встреч', title: 'Повторяющиеся шаблоны', description: 'Каждый день в университет или на работу по будням. Один раз задайте время и дни повторения — следующая встреча появится сама.', note: 'Один повтор можно перенести или пропустить, не меняя остальные.' },
  { id: 'groups', screen: 'groups', label: 'Настройки → Группы', title: 'Группы встреч', description: 'Работа, учёба, личное. Создайте свои группы, дайте им названия и выберите цвета. На главном экране можно оставить только нужные встречи.', note: 'До 8 групп. Названия и цвета выбираете вы.' },
  { id: 'themes', screen: 'appearance', label: 'Настройки → Тема', title: 'Светлая и тёмная тема', description: 'Выберите светлое оформление, мягкий графит или тему телефона. Цвета ваших групп остаются прежними — меняется только окружение.', note: 'Нажмите на вариант темы прямо в телефоне.' },
];

export function Features() {
  const { theme: siteTheme } = useSiteTheme();
  const [active, setActive] = useState<PreviewMode>('alarm');
  const [theme, setTheme] = useState<ThemePreference>('system');
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const [previewRevision, setPreviewRevision] = useState(0);
  const current = features.find(feature => feature.id === active)!;
  return <section id="features" className="features-section" aria-labelledby="features-title">
    <div className="page-container features-grid">
      <div className="feature-copy"><p className="section-index">02 / В вашем ритме</p><h2 id="features-title">Не новая привычка.<br /><span>Просто легче жить.</span></h2>
        <div className="feature-options" aria-label="Возможности приложения">{features.map((feature, index) => <button key={feature.id} aria-controls="feature-preview" aria-pressed={feature.id === active} className={feature.id === active ? 'active' : ''} onClick={() => { setActive(feature.id); setPreviewRevision(value => value + 1); }}><span className="feature-number">0{index + 1}</span><span>{feature.title}</span><Arrow /></button>)}</div>
        <div className="feature-description" aria-live="polite" key={active}><p>{current.description}</p><span>{current.note}</span></div>
        <p className="privacy-note">Ваши планы остаются на вашем телефоне.<br />Без аккаунта и облачной синхронизации.</p>
      </div>
      <div id="feature-preview" className="feature-product">
        <AppPreview key={`${active}-${previewRevision}`} theme={active === 'themes' ? resolveTheme(theme, systemDark ? 'dark' : 'light') : siteTheme} appearancePreference={theme} onAppearanceChange={setTheme} mode={active} initialScreen={current.screen} />
        <p className="feature-preview-label">{current.label}</p>
      </div>
    </div>
  </section>;
}
