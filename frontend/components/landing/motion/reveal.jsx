'use client';
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
import { useEffect, useRef, useState } from 'react';
const revealCallbacks = new Map();
let sharedObserver = null;
export function Reveal({ children, variant = 'fade-up', className = '' }) {
    const ref = useRef(null);
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        const node = ref.current;
        if (!node)
            return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            queueMicrotask(() => setVisible(true));
            return;
        }
        if (!sharedObserver)
            sharedObserver = new IntersectionObserver((entries) => {
                var _a;
                for (const entry of entries)
                    if (entry.isIntersecting) {
                        (_a = revealCallbacks.get(entry.target)) === null || _a === void 0 ? void 0 : _a();
                        revealCallbacks.delete(entry.target);
                        sharedObserver === null || sharedObserver === void 0 ? void 0 : sharedObserver.unobserve(entry.target);
                    }
            }, { threshold: 0.15 });
        revealCallbacks.set(node, () => setVisible(true));
        sharedObserver.observe(node);
        return () => { revealCallbacks.delete(node); sharedObserver === null || sharedObserver === void 0 ? void 0 : sharedObserver.unobserve(node); };
    }, []);
    return <div ref={ref} className={`iv-reveal iv-${variant} ${visible ? 'is-visible' : ''} ${className}`}>{children}</div>;
}
export function SplitHeading({ children, className = '' }) {
    return <span className={`iv-split ${className}`} aria-label={children}>{children.split(' ').map((word, i) => <span className="iv-word-mask" key={`${word}-${i}`} aria-hidden="true"><span style={{ transitionDelay: `${i * 60}ms` }}>{word}&nbsp;</span></span>)}</span>;
}
export function MagneticButton(_a) {
    var { children, className = '' } = _a, props = __rest(_a, ["children", "className"]);
    return <a {...props} className={`iv-magnetic ${className}`} onMouseMove={(e) => { if (window.matchMedia('(hover: hover)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${(e.clientX - r.left - r.width / 2) * .08}px`);
        e.currentTarget.style.setProperty('--my', `${(e.clientY - r.top - r.height / 2) * .08}px`);
    } }} onMouseLeave={(e) => { e.currentTarget.style.setProperty('--mx', '0px'); e.currentTarget.style.setProperty('--my', '0px'); }}>{children}</a>;
}
