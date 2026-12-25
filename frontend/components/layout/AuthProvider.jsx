'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getCurrentUser, setCurrentUser } from '@/lib/auth';
const AuthContext = createContext(null);
// The parts of the user that pages show or check on the server.
const identity = (user) => (user ? JSON.stringify([user.id, user.name, user.email, user.phone ?? '', user.role]) : '');
export function AuthProvider({ initialUser, children }) {
    const [user, setUser] = useState(initialUser);
    const router = useRouter();
    // What the server last rendered the page for. The page is only rendered again when this changes.
    const rendered = useRef(identity(initialUser));
    // Guests opening an invitation have no account, so their page skips the login check.
    const isGuestPage = /^\/(?:i|s|rsvp)\//.test(usePathname());
    useEffect(() => {
        let authChanged = false;
        if (!isGuestPage) void fetch('/api/auth', { cache: 'no-store' }).then(async (response) => {
            if (authChanged)
                return;
            if (!response.ok) {
                setCurrentUser(null);
                return;
            }
            setCurrentUser(await response.json());
        }).catch(() => undefined);
        const refreshIfChanged = (next) => {
            if (identity(next) === rendered.current)
                return;
            rendered.current = identity(next);
            router.refresh();
        };
        // Every sign-in method, sign-out, and profile update uses setCurrentUser.
        const sync = (event) => {
            authChanged = true;
            setUser(event.detail);
            refreshIfChanged(event.detail);
        };
        const syncStorage = (event) => {
            if (event.key !== 'auth:user' && event.key !== null)
                return;
            const user = getCurrentUser();
            setUser(user);
            refreshIfChanged(user);
        };
        window.addEventListener('auth-change', sync);
        window.addEventListener('storage', syncStorage);
        return () => {
            authChanged = true;
            window.removeEventListener('auth-change', sync);
            window.removeEventListener('storage', syncStorage);
        };
    }, [router, isGuestPage]);
    return <AuthContext.Provider value={user}>{children}</AuthContext.Provider>;
}
export function useAuthUser() {
    return useContext(AuthContext);
}
