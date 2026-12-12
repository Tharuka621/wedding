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
import { forwardRef, useId, useState } from 'react';
export const Input = forwardRef((_a, ref) => {
    var _b;
    var { label, error, type, className = '' } = _a, props = __rest(_a, ["label", "error", "type", "className"]);
    const [showPassword, setShowPassword] = useState(false);
    const generatedId = useId();
    const inputId = (_b = props.id) !== null && _b !== void 0 ? _b : generatedId;
    const isPassword = type === 'password';
    return (<div className="w-full">
        {label && (<label htmlFor={inputId} className="block text-xs text-[var(--iv-muted)] mb-2">{label}</label>)}
        <div className="relative">
          <input ref={ref} id={inputId} type={isPassword && showPassword ? 'text' : type} className={`w-full px-3 py-2.5 border rounded-xl bg-white text-[var(--iv-ink)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--iv-gold)]/50 focus:border-[var(--iv-maroon)] ${error ? 'border-red-600' : 'border-[var(--iv-gold-soft)]'} ${isPassword ? 'pr-10' : ''} ${className}`} {...props}/>
          {isPassword && (<button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--iv-muted)] hover:text-[var(--iv-maroon)] text-xs select-none min-h-11 px-2">
              {showPassword ? 'Hide' : 'Show'}
            </button>)}
        </div>
        {error && <p className="text-[var(--iv-red)] text-xs mt-1">{error}</p>}
      </div>);
});
Input.displayName = 'Input';
