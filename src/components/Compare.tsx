// The old design beside the new one, page by page. A desktop shot (and a phone shot on a narrow screen) is one
// picture with a line to drag across it: old on the left, new on the right. A phone shot on a wide screen has room
// for both, side by side.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Pills from './Pills';
import { useSeen } from '../lib/hooks';

type Device = 'phone' | 'desktop';
interface Pic { src: string; srcset: string }
export interface ComparePage { id: string; label: string; points: string[]; phone: { old: Pic; new: Pic }; desktop: { old: Pic; new: Pic } }

const DEVICES = [
    { id: 'phone' as const, label: <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M11 18h2" /></svg>Phone</> },
    { id: 'desktop' as const, label: <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></svg>Desktop</> },
];
const useBefore = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function Wipe({ page, device, x, setX }: { page: ComparePage; device: Device; x: number; setX: (x: number) => void }) {
    const box = useRef<HTMLDivElement>(null);
    const [drag, setDrag] = useState(false);
    const start = useRef<{ x: number; y: number } | null>(null);
    const p = page[device], sizes = device === 'phone' ? '340px' : '(max-width: 1220px) 100vw, 1180px';
    const at = (e: React.PointerEvent | React.MouseEvent) => {
        const r = box.current!.getBoundingClientRect();
        setX(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
    };
    const end = () => { start.current = null; setDrag(false); };
    const key = (e: React.KeyboardEvent) => {
        const to = ({ ArrowLeft: x - 5, ArrowRight: x + 5, Home: 0, End: 100 } as Record<string, number>)[e.key];
        if (to == null) return;
        e.preventDefault();
        setX(Math.min(100, Math.max(0, to)));
    };
    return (
        <div className={'wipe ' + device + (drag ? ' drag' : '')} ref={box} style={{ '--x': x + '%' } as React.CSSProperties}
            // touch-action is pan-y, so an up or down swipe scrolls the page; the line only follows once a move is clearly sideways
            onPointerDown={e => { if (!e.button) start.current = { x: e.clientX, y: e.clientY }; }}
            onPointerMove={e => {
                const s = start.current;
                if (!s) return;
                if (!drag) {
                    const dx = Math.abs(e.clientX - s.x), dy = Math.abs(e.clientY - s.y);
                    if (dx < 5 || dx < dy) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDrag(true);
                }
                at(e);
            }}
            onPointerUp={end} onPointerCancel={end} onPointerLeave={() => { if (!drag) start.current = null; }} onClick={at}>
            <img key={'n' + page.id + device} src={p.new.src} srcSet={p.new.srcset} sizes={sizes} alt={`${page.label} in the new design, ${device}`} draggable={false} />
            <img key={'o' + page.id + device} className="was" src={p.old.src} srcSet={p.old.srcset} sizes={sizes} alt={`${page.label} in the old design, ${device}`} draggable={false} />
            <span className="wipe-t l" aria-hidden="true">Old</span><span className="wipe-t r" aria-hidden="true">New</span>
            <div className="wipe-h" role="slider" tabIndex={0} aria-label="How much of the old design to show" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(x)} onKeyDown={key}>
                <i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6-6 6 6 6M15 6l6 6-6 6" /></svg></i>
            </div>
        </div>
    );
}

export default function Compare({ pages }: { pages: ComparePage[] }) {
    const root = useRef<HTMLDivElement>(null);
    const [id, setId] = useState(pages[0].id);
    const [device, setDevice] = useState<Device>('desktop');
    const [wide, setWide] = useState(true);
    // The line starts almost at the right edge (old), sweeps left to show the whole new
    // page, then settles near the middle. Any touch in between stops it
    const [x, setX] = useState(94);
    const seen = useSeen(root, '0px 0px -30% 0px');
    useBefore(() => {
        const m = matchMedia('(min-width: 861px)'), f = () => setWide(m.matches);
        f(); if (!m.matches) setDevice('phone');
        m.addEventListener('change', f);
        return () => m.removeEventListener('change', f);
    }, []);
    useEffect(() => {
        if (!seen) return;
        const a = setTimeout(() => setX(v => (v === 94 ? 4 : v)), 500);
        const b = setTimeout(() => setX(v => (v === 4 ? 45 : v)), 2600);
        return () => { clearTimeout(a); clearTimeout(b); };
    }, [seen]);
    const page = pages.find(p => p.id === id)!;
    const pair = device === 'phone' && wide;
    return (
        <div className={'cmpr' + (device === 'phone' ? ' is-phone' : '')} ref={root}>
            <div className="cmpr-bar">
                <Pills label="Page" items={pages.map(p => ({ id: p.id, label: p.label }))} value={id} onChange={setId} />
                <Pills label="Device" className="seg" items={DEVICES} value={device} onChange={setDevice} />
            </div>
            <div className="cmpr-main">
                {pair
                    ? <div className="pair">{(['old', 'new'] as const).map(v => <figure key={v} className={v}>
                        <figcaption>{v === 'old' ? 'Old' : 'New'}</figcaption>
                        <img key={page.id} src={page.phone[v].src} srcSet={page.phone[v].srcset} sizes="340px" alt={`${page.label} in the ${v} design, phone`} />
                    </figure>)}</div>
                    : <Wipe page={page} device={device} x={x} setX={setX} />}
                <div className="cmpr-notes" key={page.id}>
                    <h3>{page.label}</h3>
                    <ul>{page.points.map(t => <li key={t}>{t}</li>)}</ul>
                </div>
            </div>
        </div>
    );
}
