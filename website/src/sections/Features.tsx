import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useNarrow } from '../hooks/use-narrow';
import { AppPreview, type PreviewScreen } from '../components/AppPreview';
import { t } from '../lib/i18n.ts';

const features: { screen: PreviewScreen; title: string; text: string }[] = [
  { screen: 'new', title: t('Знакомые места'), text: t('Университет, зал, офис. Выберите место из подсказок — дорога, сборы и группа заполнятся сами.') },
  { screen: 'buffer', title: t('Запас времени'), text: t('Добавьте 5, 10 или 15 минут на пробки и лифт. Сигналы придут раньше, время встречи не изменится.') },
  { screen: 'calendar', title: t('Календарь'), text: t('Полоска над встречей показывает сборы и дорогу. Встречу можно перетащить на другое время или день.') },
  { screen: 'templates', title: t('Повторы'), text: t('Пары по будням, зал по вторникам. Один повтор можно перенести или пропустить, не меняя остальные.') },
  { screen: 'backup', title: t('Резервная копия'), text: t('Сохраните встречи, шаблоны и группы в файл. С ним всё вернётся на новый телефон.') },
];

export function Features() {
  const narrow = useNarrow();
  const [active, setActive] = useState(0);

  function open(index: number, row: HTMLElement) {
    const before = row.getBoundingClientRect().top;
    flushSync(() => setActive(index));
    // A tall row closing above must not push the tapped one off the screen.
    if (narrow) window.scrollBy({ top: row.getBoundingClientRect().top - before, behavior: 'instant' });
  }

  return <section id="features" className="features-section" aria-labelledby="features-title">
    <div className="page-container features-grid">
      <div>
        <h2 id="features-title">{t('Настройте один раз')}</h2>
        <div className="feature-list">{features.map((feature, index) => <div key={feature.screen} className={'feature ' + (index === active ? 'open' : '')}>
          <h3><button aria-expanded={index === active} aria-controls={'feature-' + feature.screen} onClick={event => open(index, event.currentTarget)}>{feature.title}</button></h3>
          <div id={'feature-' + feature.screen} className="feature-body" inert={index !== active}><div><p>{feature.text}</p>{narrow && <AppPreview inline initialScreen={feature.screen} />}</div></div>
        </div>)}</div>
      </div>
      {!narrow && <div className="feature-phone"><AppPreview key={active} initialScreen={features[active].screen} /></div>}
    </div>
  </section>;
}
