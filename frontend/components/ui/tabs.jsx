'use client';
import { useState } from 'react';
export function Tabs({ tabs, defaultTab, className = '' }) {
    var _a, _b;
    const [active, setActive] = useState((_b = defaultTab !== null && defaultTab !== void 0 ? defaultTab : (_a = tabs[0]) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : '');
    const current = tabs.find((t) => t.id === active);
    return (<div className={className}>
      <div className="iv-tabs-ui flex border-b border-[var(--iv-gold-soft)]">
        {tabs.map((tab) => (<button key={tab.id} onClick={() => setActive(tab.id)} className={`px-4 py-2.5 text-sm transition-colors relative ${active === tab.id
                ? 'text-[var(--iv-maroon)] font-medium after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[var(--iv-gold)]'
                : 'text-[var(--iv-muted)] hover:text-[var(--iv-maroon)]'}`}>
            {tab.label}
          </button>))}
      </div>
      <div className="pt-4">{current === null || current === void 0 ? void 0 : current.content}</div>
    </div>);
}
