import type { PlannedEvent } from '../types/event';
import type { MeetingTemplate } from '../types/template';

export type PlaceSuggestion = {
  key: string;
  place: string;
  travelMinutes: number;
  preparationMinutes: number;
  groupId: string | null;
};

type Variant = PlaceSuggestion & { count: number; last: string };
type Entry = { count: number; last: string; aliases: Set<string>; variants: Map<string, Variant> };
export type KnownPlace = PlaceSuggestion & { aliases: string[] };

export function placeKey(value: string) {
  return value.trim().toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\s+/g, ' ');
}

// Templates express a habit more clearly than a single past meeting.
const TEMPLATE_WEIGHT = 3;

/** Most used places first, each with its usual (not merely latest) durations. */
export function collectPlaces(
  events: readonly PlannedEvent[],
  templates: readonly MeetingTemplate[],
): KnownPlace[] {
  const entries = new Map<string, Entry>();
  function add(
    source: Pick<PlannedEvent, 'place' | 'travelMinutes' | 'preparationMinutes' | 'groupId'>,
    weight: number,
    last: string,
    alias?: string,
  ) {
    const key = placeKey(source.place);
    if (!key) return;
    const entry: Entry = entries.get(key) ??
      { count: 0, last: '', aliases: new Set([key]), variants: new Map() };
    entries.set(key, entry);
    entry.count += weight;
    if (last > entry.last) entry.last = last;
    if (alias) entry.aliases.add(placeKey(alias));
    const { travelMinutes, preparationMinutes, groupId } = source;
    const id = `${travelMinutes}:${preparationMinutes}`;
    const variant = entry.variants.get(id);
    const latest = !variant || last >= variant.last;
    entry.variants.set(id, {
      key, travelMinutes, preparationMinutes,
      place: latest ? source.place.trim() : variant.place,
      groupId: latest ? groupId : variant.groupId,
      count: (variant?.count ?? 0) + weight,
      last: latest ? last : variant.last,
    });
  }
  for (const event of events) {
    if (event.kind !== 'reminder')
      add(event, 1, `${event.eventDate ?? ''}T${event.arrivalTime}`);
  }
  for (const template of templates) add(template, TEMPLATE_WEIGHT, '', template.name);

  return [...entries.values()]
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last))
    .map(({ aliases, variants }) => {
      const [{ count: _count, last: _last, ...usual }] = [...variants.values()].sort(
        (a, b) => b.count - a.count || b.last.localeCompare(a.last),
      );
      return { ...usual, aliases: [...aliases] };
    });
}

/** Empty query: habits. Otherwise start of name, then start of a word, then any part. */
export function matchPlaces(places: readonly KnownPlace[], query: string, limit = 5) {
  const text = placeKey(query);
  if (!text) return places.slice(0, limit);
  const rank = (place: KnownPlace) => Math.min(...place.aliases.map((alias) =>
    alias.startsWith(text) ? 0 : alias.includes(' ' + text) ? 1
      : text.length > 1 && alias.includes(text) ? 2 : 3));
  return places
    .map((place) => ({ place, rank: rank(place) }))
    .filter((item) => item.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((item) => item.place);
}
