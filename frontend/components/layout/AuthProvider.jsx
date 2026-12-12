'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getCurrentUser, setCurrentUser } from '@/lib/auth';
const AuthContext = createContext(null);
export function AuthProvider({ initialUser, children }) {
    const [user, setUser] = useState(initialUser);
    const router = useRouter();
    useEffect(() => {
        let authChanged = false;
        void fetch('/api/auth', { cache: 'no-store' }).then(async (response) => {
            if (authChanged)
                return;
            if (!response.ok) {
                setCurrentUser(null);
                return;
            }
            setCurrentUser(await response.json());
        }).catch(() => undefined);
        // Every sign-in method, sign-out, and profile update uses setCurrentUser.
        const sync = (event) => {
            authChanged = true;
            setUser(event.detail);
            router.refresh();
        };
        const syncStorage = (event) => {
            if (event.key !== 'auth:user' && event.key !== null)
                return;
            setUser(getCurrentUser());
            router.refresh();
        };
        window.addEventListener('auth-change', sync);
        window.addEventListener('storage', syncStorage);
        return () => {
            authChanged = true;
            window.removeEventListener('auth-change', sync);
            window.removeEventListener('storage', syncStorage);
        };
    }, [router]);
    return <AuthContext.Provider value={user}>{children}</AuthContext.Provider>;
}
export function useAuthUser() {
    return useContext(AuthContext);
}
