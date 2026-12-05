import { useMemo, useState, type CSSProperties } from 'react';
import { StayPicker, todayIn, type IsoWeekday, type Reason, type ReasonCode, type StayPickerLabels } from 'stay-picker';

const THEMES = {
  Lagoon: { '--sp-accent': '#0f766e', '--sp-range': '#ccfbf1', '--sp-range-fg': '#134e4a', '--sp-bg': '#ffffff', '--sp-fg': '#1c1f24', '--sp-border': '#e5e7eb' },
  Sunlit: { '--sp-accent': '#fbbf24', '--sp-accent-fg': '#1f2a1e', '--sp-range': '#fef3c7', '--sp-range-fg': '#134e4a', '--sp-bg': '#ffffff', '--sp-fg': '#0f2a2a', '--sp-border': '#e2e8f0' },
  Riviera: { '--sp-accent': '#1d4ed8', '--sp-range': '#dbeafe', '--sp-range-fg': '#1e3a8a', '--sp-bg': '#ffffff', '--sp-fg': '#0f172a', '--sp-border': '#e2e8f0' },
  Midnight: { '--sp-accent': '#fcd34d', '--sp-accent-fg': '#14161c', '--sp-range': '#1f2a44', '--sp-range-fg': '#fde68a', '--sp-bg': '#14161c', '--sp-fg': '#e5e7eb', '--sp-border': '#2a2d36', '--sp-muted': '#9a9ca6', '--sp-unavailable': '#5f626c', '--sp-error': '#fda4af', '--sp-error-bg': '#3b0d1c' },
} as const;
type ThemeName = keyof typeof THEMES;

type Lang = 'en-US' | 'de-DE' | 'fr-FR' | 'ja-JP';

const LABELS: Record<Lang, Partial<StayPickerLabels>> = {
  'en-US': {},
  'de-DE': { previousMonth: 'Vorheriger Monat', nextMonth: 'Nächster Monat', clear: 'Zurücksetzen', selectCheckIn: 'Anreisedatum wählen.', checkIn: 'Anreise', checkOut: 'Abreise', unavailable: 'Nicht verfügbar', nights: (n) => `${n} ${n === 1 ? 'Nacht' : 'Nächte'}` },
  'fr-FR': { previousMonth: 'Mois précédent', nextMonth: 'Mois suivant', clear: 'Effacer', selectCheckIn: 'Choisissez une date d’arrivée.', checkIn: 'Arrivée', checkOut: 'Départ', unavailable: 'Indisponible', nights: (n) => `${n} nuit${n > 1 ? 's' : ''}` },
  'ja-JP': { previousMonth: '前の月', nextMonth: '次の月', clear: 'クリア', selectCheckIn: 'チェックイン日を選択してください。', checkIn: 'チェックイン', checkOut: 'チェックアウト', unavailable: '予約不可', nights: (n) => `${n}泊` },
};

const REASONS: Record<Exclude<Lang, 'en-US'>, Partial<Record<ReasonCode, (r: Reason) => string>>> = {
  'de-DE': {
    'min-stay': (r) => `Mindestaufenthalt: ${r.nights} Nächte.`,
    'blocked-arrival': () => 'An diesem Tag ist keine Anreise möglich.',
    'unavailable-night': () => 'Diese Nacht ist bereits gebucht.',
    'crosses-unavailable': (r) => `Der Aufenthalt überschneidet sich mit einer Buchung am ${r.date}.`,
    'before-earliest-arrival': () => 'Dieses Datum liegt in der Vergangenheit.',
    'no-valid-checkout': (r) => `Ab hier passt kein Aufenthalt von ${r.nights} Nächten.`,
  },
  'fr-FR': {
    'min-stay': (r) => `Séjour minimum : ${r.nights} nuits.`,
    'blocked-arrival': () => 'Aucune arrivée possible ce jour-là.',
    'unavailable-night': () => 'Cette nuit est déjà réservée.',
    'crosses-unavailable': (r) => `Le séjour chevauche une réservation le ${r.date}.`,
    'before-earliest-arrival': () => 'Cette date est déjà passée.',
    'no-valid-checkout': (r) => `Aucun séjour de ${r.nights} nuits ne tient à partir d’ici.`,
  },
  'ja-JP': {
    'min-stay': (r) => `最低${r.nights}泊からご予約いただけます。`,
    'blocked-arrival': () => 'この日はチェックインできません。',
    'unavailable-night': () => 'この日はすでに予約済みです。',
    'crosses-unavailable': (r) => `${r.date}は予約済みのため、この期間は選べません。`,
    'before-earliest-arrival': () => '過去の日付は選べません。',
    'no-valid-checkout': (r) => `ここからは${r.nights}泊の滞在ができません。`,
  },
};

export function ThemeLab() {
  const [theme, setTheme] = useState<ThemeName>('Sunlit');
  const [radius, setRadius] = useState(999);
  const [lang, setLang] = useState<Lang>('en-US');
  const [weekStart, setWeekStart] = useState<IsoWeekday>(1);

  const today = useMemo(() => todayIn('Europe/Paris'), []);
  const rules = useMemo(
    () => ({
      timeZone: 'Europe/Paris',
      minNights: 2,
      blockedArrivals: { weekdays: [7] as IsoWeekday[] },
      unavailable: [
        { start: today.add({ days: 3 }).toString(), end: today.add({ days: 6 }).toString() },
        { start: today.add({ days: 12 }).toString(), end: today.add({ days: 14 }).toString() },
      ],
    }),
    [today],
  );

  const style = { ...THEMES[theme], '--sp-radius': radius >= 40 ? '999px' : `${radius}px` } as unknown as CSSProperties;
  const css = Object.entries(style)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');

  return (
    <div className="themelab">
      <div className="theme-controls">
        <div className="swatches" role="radiogroup" aria-label="Theme">
          {(Object.keys(THEMES) as ThemeName[]).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={theme === t} className={theme === t ? 'swatch on' : 'swatch'} onClick={() => setTheme(t)}>
              <i style={{ background: THEMES[t]['--sp-accent'] }} />
              <i style={{ background: THEMES[t]['--sp-range'] }} />
              <i style={{ background: THEMES[t]['--sp-bg'] }} />
              <span>{t}</span>
            </button>
          ))}
        </div>
        <label className="slider">
          <span>Corner radius</span>
          <input type="range" min={0} max={40} value={Math.min(radius, 40)} onChange={(e) => setRadius(Number(e.target.value))} />
          <code>{radius >= 40 ? 'pill' : `${radius}px`}</code>
        </label>
        <div className="seg" role="radiogroup" aria-label="Language">
          {(Object.keys(LABELS) as Lang[]).map((l) => (
            <button key={l} type="button" role="radio" aria-checked={lang === l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>
              {l}
            </button>
          ))}
        </div>
        <div className="seg" role="radiogroup" aria-label="Week starts on">
          <button type="button" role="radio" aria-checked={weekStart === 1} className={weekStart === 1 ? 'on' : ''} onClick={() => setWeekStart(1)}>
            Monday first
          </button>
          <button type="button" role="radio" aria-checked={weekStart === 7} className={weekStart === 7 ? 'on' : ''} onClick={() => setWeekStart(7)}>
            Sunday first
          </button>
        </div>
        <pre className="css-out">
          <code>{`.booking .sp-root {\n${css}\n}`}</code>
        </pre>
      </div>
      <div className="theme-stage" style={style}>
        <StayPicker
          key={`${lang}-${weekStart}`}
          className="sp-light"
          rules={rules}
          months={1}
          mobileBreakpoint={0}
          locale={lang}
          weekStartsOn={weekStart}
          labels={LABELS[lang]}
          formatReason={lang === 'en-US' ? undefined : (r) => REASONS[lang][r.code]?.(r) ?? r.message}
        />
      </div>
    </div>
  );
}
