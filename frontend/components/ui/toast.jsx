export function Toast({ children, className = '' }) {
    return <div role="status" className={`iv-toast ${className}`}>{children}</div>;
}
