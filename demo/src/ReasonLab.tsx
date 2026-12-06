import { useEffect, useRef, useState } from 'react';
import { REASON_PRIORITY, StayPicker, checkArrival, checkStay, type ReasonCode } from 'stay-picker';
import { Play } from 'lucide-react';
import { REASON_INFO, SCENARIOS } from './data';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function ReasonLab({ theme }: { theme: 'light' | 'dark' }) {
  const [code, setCode] = useState<ReasonCode>('blocked-arrival');
  const [playing, setPlaying] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const s = SCENARIOS.find((x) => x.code === code)!;

  const result =
    s.call.fn === 'checkStay'
      ? checkStay({ checkIn: s.call.checkIn, checkOut: s.call.checkOut }, s.rules)
      : checkArrival(s.call.date, s.rules);
  const callText =
    s.call.fn === 'checkStay'
      ? `checkStay({ checkIn: '${s.call.checkIn}', checkOut: '${s.call.checkOut}' }, rules)`
      : `checkArrival('${s.call.date}', rules)`;

  const play = async () => {
    if (!stage.current || playing) return;
    setPlaying(true);
    for (const iso of s.clicks) {
      const btn = stage.current.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`);
      if (!btn) continue;
      btn.classList.add('ghost-tap');
      await wait(450);
      btn.click();
      btn.classList.remove('ghost-tap');
      await wait(550);
    }
    setPlaying(false);
  };

  useEffect(() => setPlaying(false), [code]);

  return (
    <div className="lab">
      <ol className="keytags" aria-label="Reason codes">
        {SCENARIOS.map((x) => (
          <li key={x.code}>
            <button type="button" aria-pressed={code === x.code} onClick={() => setCode(x.code)}>
              <span className="keytag-num">{REASON_PRIORITY[x.code]}</span>
              <span className="keytag-text">
                <strong>{REASON_INFO[x.code].title}</strong>
                <code>{x.code}</code>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="lab-stage">
        <div className="lab-intro">
          <h3>
            <code className="keytag big">{code}</code> {REASON_INFO[code].title}
          </h3>
          <p>{REASON_INFO[code].when}</p>
          <pre className="rules-line">
            <code>rules = {s.rulesText}</code>
          </pre>
        </div>

        <div className="lab-grid">
          <div className="lab-picker" ref={stage}>
            {s.clicks.length > 0 ? (
              <>
                <p className="lab-steps">{s.instruction}</p>
                <StayPicker
                  key={code}
                  className={theme === 'dark' ? 'demo-picker sp-dark' : 'demo-picker sp-light'}
                  rules={s.rules}
                  months={1}
                  mobileBreakpoint={0}
                  initialMonth="2026-03"
                />
                <button type="button" className="play" onClick={play} disabled={playing}>
                  {playing ? (
                    'Playing…'
                  ) : (
                    <>
                      <Play size={15} fill="currentColor" aria-hidden="true" /> Play it for me
                    </>
                  )}
                </button>
              </>
            ) : (
              <div className="lab-noui">
                <p>{s.instruction}</p>
              </div>
            )}
          </div>
          <div className="lab-code">
            <span className="label">Same check in code</span>
            <pre>
              <code>
                {callText}
                {'\n\n// →\n'}
                {JSON.stringify({ ok: result.ok, reason: result.reason, ...('nights' in result ? { nights: result.nights } : {}) }, null, 2)}
              </code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
