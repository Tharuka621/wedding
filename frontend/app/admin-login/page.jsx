'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { setCurrentUser } from '@/lib/auth';
export default function AdminLogin() { const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const router = useRouter(); async function submit(e) { e.preventDefault(); setError(''); const r = await fetch('/api/admin/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }); const data = await r.json(); if (!r.ok) {
    setError(data.error || 'Sign in failed.');
    return;
} setCurrentUser(Object.assign(Object.assign({}, data.user), { provider: 'email', role: 'admin' })); router.push('/admin'); router.refresh(); } return <main className="grid min-h-screen place-items-center bg-[var(--iv-ivory)] p-4"><form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--iv-gold-soft)] bg-white p-7"><h1 className="text-3xl">Admin sign in</h1>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}<label className="block text-sm">Email<input className="mt-1 w-full rounded-lg border p-3" type="email" value={email} onChange={e => setEmail(e.target.value)} required/></label><label className="block text-sm">Password<input className="mt-1 w-full rounded-lg border p-3" type="password" value={password} onChange={e => setPassword(e.target.value)} required/></label><button className="rounded-lg bg-[var(--iv-maroon)] px-5 py-3 text-white">Sign in</button></form></main>; }
