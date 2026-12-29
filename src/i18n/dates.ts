import { getLanguage, type Language } from './translate';

// Written out so dates look the same on every phone and in background work.
const MONTHS: Record<Language, { long: string; short: string }> = {
  ru: {
    long: 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря',
    short: 'янв. февр. мар. апр. мая июн. июл. авг. сент. окт. нояб. дек.',
  },
  en: {
    long: 'January February March April May June July August September October November December',
    short: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec',
  },
  ro: {
    long: 'ianuarie februarie martie aprilie mai iunie iulie august septembrie octombrie noiembrie decembrie',
    short: 'ian. feb. mar. apr. mai iun. iul. aug. sept. oct. nov. dec.',
  },
  es: {
    long: 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre',
    short: 'ene. feb. mar. abr. may. jun. jul. ago. sept. oct. nov. dic.',
  },
  de: {
    long: 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember',
    short: 'Jan. Feb. März Apr. Mai Juni Juli Aug. Sept. Okt. Nov. Dez.',
  },
};

const LOCALE_TAGS: Record<Language, string> = {
  ru: 'ru-RU',
  en: 'en-GB',
  ro: 'ro-RO',
  es: 'es-ES',
  de: 'de-DE',
};

export function monthName(month: number, style: 'long' | 'short' = 'long') {
  return MONTHS[getLanguage()][style].split(' ')[month];
}

function dayNumber(day: number) {
  return getLanguage() === 'de' ? `${day}.` : String(day);
}

export function formatDayMonth(day: number, month: number, style: 'long' | 'short' = 'long') {
  const of = getLanguage() === 'es' && style === 'long' ? 'de ' : '';
  return `${dayNumber(day)} ${of}${monthName(month, style)}`;
}

export function formatDayRange(first: Date, last: Date) {
  const end = formatDayMonth(last.getDate(), last.getMonth());
  return first.getMonth() === last.getMonth()
    ? `${dayNumber(first.getDate())}–${end}`
    : `${formatDayMonth(first.getDate(), first.getMonth())} – ${end}`;
}

/** Calendar heading, for example "January 2027". */
export function formatMonthYear(date: Date) {
  return date
    .toLocaleDateString(LOCALE_TAGS[getLanguage()], { month: 'long', year: 'numeric' })
    .replace(/\s*г\.$/, '');
}
