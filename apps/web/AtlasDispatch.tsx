import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { geoArea, geoMercator, geoPath } from 'd3-geo';
import type { Geometry } from 'geojson';
import { ArrowLeft, ArrowRight, Check, Compass, Map, RotateCcw, X } from 'lucide-react';
import mapData from '../../content/atlas-dispatch/maps.json';
import {
  advanceDispatch, answerDispatch, createDispatch, dispatchMapsSource, dispatchOrder,
  dispatchReviewed, dispatchScore, dispatchSource,
  type DispatchPack, type DispatchRun,
} from '../../packages/atlas-dispatch/model';
import { resolveDispatchPack } from '../../packages/atlas-dispatch/catalog';
import { cityDispatchVariantCount } from '../../packages/atlas-dispatch/generate';
import type { Country } from './types';
import './atlas-dispatch.css';

export { hasAtlasDispatch } from '../../packages/atlas-dispatch/catalog';

export type AtlasDispatchProps = {
  countryId: string;
  onClose: () => void;
  onCue?: (cue: 'correct' | 'miss' | 'stamp') => void;
  country?: Country;
  onCloseLabel?: string;
};

function bestScore(countryId: string) {
  try {
    const record = JSON.parse(localStorage.getItem(`terra-cognita.dispatch.v1:${countryId}`) || 'null');
    return record && Number.isInteger(record.firstTry) && record.firstTry >= 0 && record.firstTry <= 3 ? record.firstTry as number : null;
  } catch { return null; }
}

export default function AtlasDispatch(props: AtlasDispatchProps) {
  const [variant, setVariant] = useState(0);
  const [generation, setGeneration] = useState(0);
  const pack = useMemo(() => resolveDispatchPack(props.countryId, props.country, variant), [props.countryId, props.country, variant]);
  if (!pack) return null;
  const replay = () => {
    if (pack.kind === 'cities' && props.country) setVariant(value => (value + 1) % Math.max(1, cityDispatchVariantCount(props.country!)));
    setGeneration(value => value + 1);
  };
  return <Dispatch key={`${props.countryId}:${variant}:${generation}`} pack={pack} {...props} onReplay={replay} />;
}

function Dispatch({ pack, country, onClose, onCue, onReplay, onCloseLabel = 'Close map challenge' }: AtlasDispatchProps & { pack: DispatchPack; onReplay: () => void }) {
  const [run, setRun] = useState(() => createDispatch(pack, Date.now() >>> 0));
  const live = useRef(run);
  const [countryView, setCountryView] = useState(false);
  const [best, setBest] = useState(() => bestScore(pack.countryId));
  const dialog = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const uid = `dispatch-${useId().replace(/:/g, '')}`;
  const turn = run.queue[run.index];
  const clue = pack.clues.find(item => item.id === turn.clueId)!;
  const target = pack.sites.find(site => site.id === clue.targetId)!;
  const choices = useMemo(() => dispatchOrder(pack.sites, run.seed ^ 0x9e3779b9), [pack, run.seed]);
  const cities = pack.kind === 'cities';
  const geometry = useMemo(() => {
    const featured = (mapData.maps as Record<string, { name: string; geometry: unknown }>)[pack.countryId];
    if (featured) return featured.geometry as Geometry;
    const supplied = country!.geometry!;
    const normalize = (rings: number[][][]) => geoArea({ type: 'Polygon', coordinates: rings }) > Math.PI * 2 ? rings.map(ring => [...ring].reverse()) : rings;
    return supplied.type === 'MultiPolygon' ? { type: 'MultiPolygon' as const, coordinates: supplied.coordinates.map(normalize) } : { type: 'Polygon' as const, coordinates: normalize(supplied.coordinates) };
  }, [country, pack.countryId]);
  const drawing = useMemo(() => {
    const projection = geoMercator().fitExtent([[52, 40], [348, 212]], countryView ? geometry : {
      type: 'MultiPoint', coordinates: pack.sites.map(site => site.coordinates),
    });
    const shape = geoPath(projection);
    const points = choices.map(site => ({ site, xy: projection(site.coordinates)! }));
    // Keep actual coordinates fixed; offset colliding labels with leader lines in whole-country view.
    const labels = points.map(point => [...point.xy]);
    for (let pass = 0; pass < 8; pass++) {
      for (let a = 0; a < labels.length; a++) for (let b = a + 1; b < labels.length; b++) {
        const dx = labels[b][0] - labels[a][0], dy = labels[b][1] - labels[a][1];
        if (Math.hypot(dx, dy) < 54) {
          const direction = dx < 0 ? -1 : 1;
          labels[a][0] = Math.max(28, labels[a][0] - 11 * direction);
          labels[b][0] = Math.min(372, labels[b][0] + 11 * direction);
        }
      }
    }
    return { path: shape(geometry) || '', points, labels };
  }, [pack, countryView, geometry, choices]);

  useEffect(() => {
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    heading.current?.focus({ preventScroll: true });
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close.current(); return; }
      if (event.key !== 'Tab' || !dialog.current) return;
      const nodes = [...dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),summary,[tabindex="0"]')].filter(node => node.getClientRects().length);
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || !nodes.includes(document.activeElement as HTMLElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !nodes.includes(document.activeElement as HTMLElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keydown, true);
    return () => { document.body.style.overflow = oldOverflow; document.removeEventListener('keydown', keydown, true); };
  }, []);
  useEffect(() => {
    if (run.selection && !run.complete) {
      feedback.current?.focus({ preventScroll: true });
      feedback.current?.scrollIntoView({ block: 'nearest' });
    } else {
      dialog.current?.scrollTo({ top: 0 });
      heading.current?.focus({ preventScroll: true });
    }
  }, [run.index, run.selection, run.complete]);
  function commit(next: DispatchRun) { live.current = next; setRun(next); }
  function choose(siteId: string) {
    const next = answerDispatch(pack, live.current, siteId);
    if (next === live.current) return;
    commit(next);
    onCue?.(next.answers[next.answers.length - 1].correct ? 'correct' : 'miss');
  }
  function advance() {
    const next = advanceDispatch(live.current);
    if (next === live.current) return;
    if (next.complete) {
      const score = dispatchScore(next);
      const firstTry = Math.max(best ?? 0, score);
      setBest(firstTry);
      try { localStorage.setItem(`terra-cognita.dispatch.v1:${pack.countryId}`, JSON.stringify({ firstTry, completedAt: new Date().toISOString() })); } catch { /* Completing the game does not require storage. */ }
      onCue?.('stamp');
    }
    commit(next);
  }
  const answered = run.selection !== null;
  const answer = run.answers[run.answers.length - 1];
  const selected = choices.find(site => site.id === run.selection);
  const identified = new Set(run.answers.filter(item => item.correct).map(item => item.clueId)).size;
  const letter = (index: number) => String.fromCharCode(65 + index);

  return <div className="ad-backdrop">
    <div ref={dialog} className="atlas-dispatch" role="dialog" aria-modal="true" aria-label={`Atlas dispatch in ${pack.name}`}
      data-testid="atlas-dispatch" data-country={pack.countryId} data-question={run.complete ? '' : clue.id} data-phase={run.complete ? 'complete' : answered ? 'feedback' : 'clue'}>
      <header className="ad-header"><div><Compass size={20} /><span>ATLAS DISPATCH <small>{pack.name}</small></span></div><button onClick={onClose} className="ad-close" aria-label={onCloseLabel}><X size={20} /></button></header>
      <div className="ad-body">
        {!run.complete && <section className="ad-objective" aria-label="Your map clue">
          <div className="ad-eyebrow">{turn.retry ? 'RETURN VISIT' : `CLUE ${run.index + 1} OF 3`}<span>{Math.min(3, new Set(run.answers.filter(item => !item.retry).map(item => item.clueId)).size)} / 3 explored</span></div>
          <h2 ref={heading} tabIndex={-1}>{clue.title}</h2>
          <p className="ad-prompt">{clue.prompt}</p>
        </section>}
        <section className="ad-chart" aria-label={`${cities ? 'City' : 'Heritage'} map of ${pack.name}`}>
          <div className="ad-chart-toolbar"><span><Map size={15} /> NORTH UP</span><div role="group" aria-label="Map extent"><button aria-pressed={!countryView} onClick={() => setCountryView(false)}>Regional view</button><button aria-pressed={countryView} onClick={() => setCountryView(true)}>Whole country</button></div></div>
          <div className="ad-map" data-testid="dispatch-map">
            <svg viewBox="0 0 400 250" role="img" aria-labelledby={`${uid}-map-title`}>
              <title id={`${uid}-map-title`}>{pack.name}, {countryView ? 'whole country' : 'region around the three destinations'}, north at the top. Choose a lettered pin or its matching destination below.</title>
              <defs><pattern id={`${uid}-grid`} width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#85b1b0" strokeWidth=".4" opacity=".16" /></pattern><clipPath id={`${uid}-clip`}><rect width="400" height="250" /></clipPath></defs>
              <rect width="400" height="250" fill="#0f2a3b" /><rect width="400" height="250" fill={`url(#${uid}-grid)`} />
              <g clipPath={`url(#${uid}-clip)`}><path d={drawing.path} fill="#365a58" stroke="#a4c4af" strokeWidth="1.2" /></g>
              <g fill="#a5c6c0" fontSize="10" fontFamily="monospace"><text x="373" y="23">N</text><path d="m378 29-4 13h8Z" /><text x="13" y="239">W</text><text x="377" y="239">E</text></g>
              {drawing.points.map(({ site, xy }, index) => <g key={site.id}>
                <path d={`M${xy[0]} ${xy[1]}L${drawing.labels[index][0]} ${drawing.labels[index][1]}`} stroke="#d5c399" strokeWidth="1" />
                <circle cx={xy[0]} cy={xy[1]} r="3" fill={answered && site.id === target.id ? '#b8eeaf' : '#ffe1a0'} />
              </g>)}
            </svg>
            {drawing.points.map(({ site }, index) => <button key={site.id} type="button" className={`ad-pin${answered && site.id === target.id ? ' ad-pin--correct' : ''}${answered && site.id === run.selection && site.id !== target.id ? ' ad-pin--miss' : ''}`}
              style={{ left: `${drawing.labels[index][0] / 4}%`, top: `${drawing.labels[index][1] / 2.5}%` }}
              aria-label={`Choose ${letter(index)}: ${site.name}`} disabled={answered || run.complete} onClick={() => choose(site.id)} data-testid={`dispatch-pin-${site.id}`}>
              <span>{letter(index)}</span>
            </button>)}
          </div>
          <div className="ad-destinations" role="group" aria-label="Choose a destination">
            {choices.map((site, index) => <button key={site.id} onClick={() => choose(site.id)} disabled={answered || run.complete}
              className={`${answered && site.id === target.id ? 'ad-choice--correct' : ''}${answered && site.id === run.selection && site.id !== target.id ? ' ad-choice--miss' : ''}`}
              data-testid={`dispatch-choice-${site.id}`}><b>{letter(index)}</b><span>{site.name}</span>{answered && site.id === target.id && <Check size={16} aria-label="Correct destination" />}</button>)}
          </div>
          <details className="ad-map-details"><summary>Map details</summary>
            <p className="ad-map-caption">{countryView ? 'Country context.' : 'Zoomed to the destinations; some country edges are outside this view.'} Dots mark actual reference points; lines connect offset letter labels.</p>
            <p className="ad-cartography">Cartography: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a> · {cities ? 'city reference points from the atlas.' : 'representative heritage points from UNESCO.'}</p>
          </details>
        </section>
        <section className="ad-message">
          {run.complete ? <>
            <span className="ad-eyebrow">DISPATCH FILED</span><h2 ref={heading} tabIndex={-1}>You put history on the map.</h2>
            <p className="ad-score"><strong>{dispatchScore(run)} / 3</strong> located on your first try</p>
            <p>{identified} of 3 destinations correctly located during this dispatch. Missed clues return once after other destinations.</p>
            <ul className="ad-recap">{pack.sites.map(site => <li key={site.id}><Map size={15} />{site.name}</li>)}</ul>
            {best !== null && <p className="ad-best">Best first try record: {best} / 3</p>}
            <button className="ad-primary" onClick={onClose}><ArrowLeft size={17} />{onCloseLabel}</button>
            <button className="ad-secondary" onClick={onReplay}><RotateCcw size={15} />Replay dispatch</button>
          </> : <>
            {!answered ? <>
              <details className="ad-help"><summary>Need a compass clue?</summary><p>{clue.direction}</p></details>
            </> : <div className={`ad-feedback${answer.correct ? ' ad-feedback--correct' : ''}`} ref={feedback} tabIndex={-1} aria-live="polite" data-testid="dispatch-explanation">
              <strong>{answer.correct ? 'Destination found.' : `You chose ${selected?.name}. Find ${target.name}.`}</strong>
              <p>{clue.explanation}</p>
              {!answer.correct && !turn.retry && <p className="ad-return-note">We’ll revisit this clue after the other destinations.</p>}
              <details className="ad-sources"><summary>Source &amp; map reference</summary><p>{target.coordinateNote} Coordinates: {Math.abs(target.coordinates[1]).toFixed(3)}° {target.coordinates[1] < 0 ? 'S' : 'N'}, {Math.abs(target.coordinates[0]).toFixed(3)}° {target.coordinates[0] < 0 ? 'W' : 'E'}.</p>
                {target.sourceId ? <><a href={dispatchSource(target.sourceId)} target="_blank" rel="noreferrer">UNESCO: site history</a><a href={dispatchMapsSource(target.sourceId)} target="_blank" rel="noreferrer">UNESCO: geographic table</a></> : <a href={target.sourceUrl || pack.sourceUrl || 'https://www.naturalearthdata.com/'} target="_blank" rel="noreferrer">{pack.sourceLabel || 'Atlas coordinate source'}</a>}
                <small>{cities ? 'Compass comparisons use the supplied atlas city reference points.' : `Teaching text checked ${dispatchReviewed}. Compass comparisons are calculated from these points.`}</small></details>
              <button className="ad-primary" onClick={advance}>{run.index === run.queue.length - 1 ? 'Finish dispatch' : 'Next clue'}<ArrowRight size={17} /></button>
            </div>}
          </>}
        </section>
      </div>
    </div>
  </div>;
}
