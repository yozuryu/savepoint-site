// The old design beside the new one, page by page: one screenshot across the whole window with a line to drag over it,
// old on the left, new on the right, and a row of games under it to pick the page. Screens up to 700px get the phone shots.
import { useCallback, useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../lib/hub';

interface Pic { src: string; srcset: string }
type Shots = { old: Pic; new: Pic };
export interface ComparePage { id: string; label: string; points: string[]; art: string; phone: Shots; desktop: Shots }

const PHONE = '(max-width: 700px)', REST = 42;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Downloads a page's two shots, in the size this screen will use, so picking it never shows a gap. */
const loaded = new Map<string, Promise<unknown>>();
const load = (p: ComparePage) => {
    const d = matchMedia(PHONE).matches ? 'phone' : 'desktop', key = p.id + d;
    if (!loaded.has(key)) loaded.set(key, Promise.all([p[d].old, p[d].new].map(pic => {
        const i = new Image();
        i.sizes = '100vw'; i.srcset = pic.srcset; i.src = pic.src;
        return i.decode().catch(() => { loaded.delete(key); });
    })));
    return loaded.get(key)!;
};

function Shot({ page, v }: { page: ComparePage; v: 'old' | 'new' }) {
    return (
        <picture className={v}>
            <source media={PHONE} srcSet={page.phone[v].srcset} sizes="100vw" />
            <img src={page.desktop[v].src} srcSet={page.desktop[v].srcset} sizes="100vw" alt={`${page.label} in the ${v} design`} draggable={false} />
        </picture>
    );
}

export default function Compare({ pages }: { pages: ComparePage[] }) {
    const box = useRef<HTMLDivElement>(null), rail = useRef<HTMLDivElement>(null);
    const [id, setId] = useState(pages[0].id);
    // The page on screen, and for a moment the one fading in over it
    const [layers, setLayers] = useState([{ k: 0, id: pages[0].id }]);
    const [line, setLine] = useState({ x: 94, ms: 0 });
    const [drag, setDrag] = useState(false);
    const run = useRef(0);          // the newest pick: an older one still loading or fading stops
    const held = useRef(false);     // a hand on the line stops its own moves
    const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
    const page = pages.find(p => p.id === id)!;

    // First time on screen the line sweeps from old to new and settles; meanwhile the other pages load, one after another
    useEffect(() => {
        const el = box.current!;
        let on = true;
        const io = new IntersectionObserver(async ([e]) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            const mine = run.current, free = () => on && !held.current && run.current === mine;
            if (reducedMotion()) setLine({ x: 50, ms: 0 });
            else {
                await wait(450);
                if (free()) setLine({ x: 5, ms: 1300 });
                await wait(1700);
                if (free()) setLine({ x: 44, ms: 900 });
            }
            if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
            for (const p of pages.slice(1)) { if (!on) return; await load(p); }
        }, { threshold: .6 });
        io.observe(el);
        return () => { on = false; io.disconnect(); };
    }, [pages]);

    const pick = useCallback(async (p: ComparePage, btn: HTMLElement) => {
        const me = ++run.current;
        held.current = false;
        setId(p.id);
        const r = rail.current!;
        if (r.scrollWidth > r.clientWidth) r.scrollTo({ left: btn.offsetLeft - (r.clientWidth - btn.offsetWidth) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
        await load(p);
        if (me !== run.current) return;
        setLayers(l => [...l, { k: me, id: p.id }]);
        if (!reducedMotion()) {
            setLine({ x: 96, ms: 0 });
            await wait(220);
            if (me === run.current && !held.current) setLine({ x: REST, ms: 1100 });
        }
        await wait(340);
        if (me === run.current) setLayers(l => l.filter(x => x.k === me));
    }, []);

    const at = (e: React.PointerEvent | React.MouseEvent) => {
        const r = box.current!.getBoundingClientRect();
        return Math.min(98, Math.max(2, ((e.clientX - r.left) / r.width) * 100));
    };
    const end = () => { if (drag) setDrag(false); else start.current = null; };
    const key = (e: React.KeyboardEvent) => {
        const now = line.x, to = ({ ArrowLeft: now - 5, ArrowRight: now + 5, Home: 2, End: 98 } as Record<string, number>)[e.key];
        if (to == null) return;
        e.preventDefault();
        held.current = true;
        setLine({ x: Math.min(98, Math.max(2, to)), ms: 120 });
    };

    return (
        <div className="win">
            <div className={'wipe' + (drag ? ' drag' : '')} ref={box}
                style={{ '--x': line.x + '%', transition: line.ms ? `--x ${line.ms}ms cubic-bezier(.6, 0, .15, 1)` : 'none' } as React.CSSProperties}
                // touch-action is pan-y, so an up or down swipe scrolls the page; the line only follows a move that is clearly sideways
                onPointerDown={e => { if (!e.button) start.current = { x: e.clientX, y: e.clientY, moved: false }; }}
                onPointerMove={e => {
                    const s = start.current;
                    if (!s || (!drag && s.moved)) return;
                    if (!drag) {
                        const dx = Math.abs(e.clientX - s.x), dy = Math.abs(e.clientY - s.y);
                        if (dx < 5 || dx < dy) return;
                        s.moved = held.current = true;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setDrag(true);
                    }
                    setLine({ x: at(e), ms: 0 });
                }}
                onPointerUp={() => { if (drag) setDrag(false); }} onPointerCancel={() => { setDrag(false); start.current = null; }} onPointerLeave={end}
                onClick={e => {
                    const s = start.current;
                    start.current = null;
                    if (!s || s.moved) return;
                    held.current = true;
                    setLine({ x: at(e), ms: 350 });
                }}>
                {layers.map((l, i) => {
                    const p = pages.find(q => q.id === l.id)!;
                    return <div className={'layer' + (l.k ? ' in' : '')} key={l.k} aria-hidden={i < layers.length - 1 || undefined}><Shot page={p} v="new" /><Shot page={p} v="old" /></div>;
                })}
                {/* Each word is cut by the line like its picture, so it never names the wrong side */}
                <div className="word old" aria-hidden="true"><b>Old</b></div><div className="word new" aria-hidden="true"><b>New</b></div>
                <div className="line" role="slider" tabIndex={0} aria-label="How much of the old design to show" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(line.x)} onKeyDown={key}>
                    <i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6-6 6 6 6M15 6l6 6-6 6" /></svg></i>
                </div>
            </div>
            <div className="dock"><div className="wrap">
                <div className="rail" ref={rail} role="group" aria-label="Page">
                    {pages.map(p => (
                        <button key={p.id} type="button" aria-pressed={p.id === id} onPointerEnter={() => load(p)} onClick={e => { if (p.id !== id) pick(p, e.currentTarget); }}>
                            <span><img src={p.art} alt="" loading="lazy" draggable={false} /></span>{p.label}
                        </button>
                    ))}
                </div>
                <ul className="pts" key={page.id} aria-live="polite">{page.points.map(t => <li key={t}>{t}</li>)}</ul>
            </div></div>
        </div>
    );
}
