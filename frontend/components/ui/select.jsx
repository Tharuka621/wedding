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
import { forwardRef, useId } from 'react';
export const Select = forwardRef((_a, ref) => {
    var { label, error, className = '', children, id } = _a, props = __rest(_a, ["label", "error", "className", "children", "id"]);
    const generatedId = useId();
    const selectId = id !== null && id !== void 0 ? id : generatedId;
    return <div className="w-full">{label && <label htmlFor={selectId} className="iv-field-label">{label}</label>}<select {...props} ref={ref} id={selectId} className={`iv-field ${error ? 'iv-field-error' : ''} ${className}`}>{children}</select>{error && <p className="iv-field-error-text">{error}</p>}</div>;
});
Select.displayName = 'Select';
