import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, CornerDownLeft, Eye, RotateCcw, Sparkles, Ticket, Volume2, X } from "lucide-react";

type Piece = { id: number; text: string; raw: string };
type Props = {
  native: string;
  english: string;
  locale: string;
  storageKey: string;
  onTap?: () => void;
  model: ReactNode;
  onHear: () => void;
  onPocket: () => void;
};

/** Keep words intact and punctuation attached; Japanese uses native word boundaries. */
function phrasePieces(native: string, locale: string): Piece[] {
  const source = native.trim();
  let pieces: string[] = [];
  if (/\s/u.test(source)) pieces = source.match(/\S+\s*/gu) || [source];
  else if (typeof Intl.Segmenter === "function") {
    for (const segment of new Intl.Segmenter(locale, { granularity: "word" }).segment(source)) {
      if (!segment.isWordLike && pieces.length) pieces[pieces.length - 1] += segment.segment;
      else pieces.push(segment.segment);
    }
  } else pieces = [source];
  // A few useful chunks are easier to handle than a screen full of tiny fragments.
  while (pieces.length > 8) {
    let shortest = 0;
    for (let i = 1; i < pieces.length - 1; i++) {
      if (pieces[i].length + pieces[i + 1].length < pieces[shortest].length + pieces[shortest + 1].length) shortest = i;
    }
    pieces.splice(shortest, 2, pieces[shortest] + pieces[shortest + 1]);
  }
  return pieces.map((raw, id) => ({ id, raw, text: raw.trim() }));
}
function bankOrder(pieces: Piece[], signature: string): Piece[] {
  let state = 2166136261;
  for (const char of signature) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  const ordered = [...pieces];
  for (let index = ordered.length - 1; index > 0; index--) {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    const next = (state >>> 0) % (index + 1);
    [ordered[index], ordered[next]] = [ordered[next], ordered[index]];
  }
  if (ordered.length > 1 && ordered.every((piece, index) => piece.id === index)) ordered.push(ordered.shift()!);
  return ordered;
}
const normalize = (value: string) => value.normalize("NFC").replace(/\s+/gu, " ").trim();

type Practice = { selected: number[]; status: "idle" | "wrong" | "correct"; view: "model" | "build" };
export default function PhraseRehearsal({ native, english, locale, storageKey, onTap, model, onHear, onPocket }: Props) {
  const signature = `${locale}:${native}`;
  const pieces = useMemo(() => phrasePieces(native, locale), [native, locale]);
  const bank = useMemo(() => bankOrder(pieces, signature), [pieces, signature]);
  const matches = (ids: number[]) => ids.length === pieces.length && normalize(ids.map(id => pieces[id].raw).join("")) === normalize(native);
  const [practice, setPractice] = useState<Practice>(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (data?.signature === signature && Array.isArray(data.selected) && data.selected.length <= pieces.length && new Set(data.selected).size === data.selected.length && data.selected.every((id: unknown) => Number.isInteger(id) && Number(id) >= 0 && Number(id) < pieces.length)) {
        return { selected: data.selected, status: data.status === "correct" && matches(data.selected) ? "correct" : "idle", view: data.view === "build" ? "build" : "model" };
      }
    } catch { /* Optional rehearsal remains usable without browser storage. */ }
    return { selected: [], status: "idle", view: "model" };
  });
  const viewBody = useRef<HTMLDivElement>(null);
  const previousView = useRef(practice.view);
  useEffect(() => {
    if (previousView.current !== practice.view) viewBody.current?.focus({ preventScroll: true });
    previousView.current = practice.view;
  }, [practice.view]);
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify({ signature, ...practice })); } catch { /* Session saving reports failures separately. */ }
  }, [practice, signature, storageKey]);
  function choose(id: number) {
    setPractice(previous => previous.selected.includes(id) || previous.status === "correct" ? previous : { ...previous, selected: [...previous.selected, id], status: "idle" });
    onTap?.();
  }
  function remove(position: number) {
    setPractice(previous => ({ ...previous, selected: previous.selected.filter((_, index) => index !== position), status: "idle" }));
    onTap?.();
  }
  function reset() { setPractice(previous => ({ ...previous, selected: [], status: "idle" })); onTap?.(); }
  const complete = practice.status === "correct";
  function changeView(view: Practice["view"]) { setPractice(previous => ({ ...previous, view })); onTap?.(); }
  const toolbar = <div className="wt-study-actions phr-study-actions"><button type="button" className="wt-subtle" onClick={onHear}><Volume2 size={16} /> Hear it slowly</button><button type="button" className="wt-primary" onClick={onPocket}><Ticket size={17} /> Pocket this phrase <ArrowRight size={17} /></button></div>;
  return <section className={`phrase-rehearsal phr-${practice.view}${complete ? " phr-complete" : ""}`} aria-label="Phrase rehearsal" data-testid="phrase-rehearsal" data-complete={complete} data-view={practice.view}>
    <div ref={viewBody} className="phr-view" tabIndex={-1}>
    {practice.view === "model" ? <>
      <div data-testid="model-phrase">{model}</div>
      <button type="button" className="phr-build-launch" onClick={() => changeView("build")}><Sparkles size={16} /> Build from memory <ArrowRight size={16} /></button>
      {toolbar}
    </> : <>
      <div className="phr-build-heading"><span>Build from memory</span><button type="button" className="phr-view-model" onClick={() => changeView("model")}><Eye size={15} /> View model phrase</button></div>
      <p className="phr-prompt">{english}</p>
      {toolbar}
      <div className="phr-reply" aria-label="Your assembled phrase" lang={locale}>
        {practice.selected.length ? practice.selected.map((id, position) => <button key={id} type="button" className="phr-piece phr-selected" onClick={() => remove(position)} aria-label={`Remove piece ${position + 1}: ${pieces[id].text}`} data-piece={id}><span>{pieces[id].text}</span><X size={12} /></button>) : <span className="phr-placeholder"><CornerDownLeft size={15} /> Tap the pieces in speaking order.</span>}
      </div>
      {!complete && <div className="phr-bank" aria-label="Available phrase pieces" lang={locale}>{bank.map(piece => <button key={piece.id} type="button" className="phr-piece" data-piece={piece.id} aria-label={`Choose piece ${piece.id + 1}: ${piece.text}`} disabled={practice.selected.includes(piece.id)} onClick={() => choose(piece.id)}>{piece.text}</button>)}</div>}
      <div className="phr-actions">
        {complete ? <span className="phr-success" role="status"><Check size={16} /> Phrase assembled.</span> : <button type="button" className="phr-check" disabled={practice.selected.length !== pieces.length} onClick={() => { setPractice(previous => ({ ...previous, status: matches(previous.selected) ? "correct" : "wrong" })); onTap?.(); }}>Check phrase <Check size={15} /></button>}
        <button type="button" className="phr-reset" onClick={reset}><RotateCcw size={14} />{complete ? "Rehearse again" : "Reset phrase"}</button>
      </div>
      {practice.status === "wrong" && <p className="phr-hint" role="status">Try a different order, or view the model phrase. Tap a piece above to lift it out.</p>}
      {complete && <p className="phr-complete-copy">Next, try it without the pieces.</p>}
    </>}
    </div>
  </section>;
}
