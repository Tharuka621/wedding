'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

const DISMISSED_KEY = 'temp-password-notice-dismissed';

function wasDismissed() {
  try {
    return window.sessionStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

/** A reminder only: customers may keep their temporary password if they wish. */
export function TempPasswordNotice() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (wasDismissed()) return;
    fetch('/api/auth').then((response) => (response.ok ? response.json() : null)).then((user) => setShow(user?.password_is_temp === true)).catch(() => {});
  }, []);

  function dismiss() {
    setShow(false);
    try {
      window.sessionStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // The notice simply returns on the next visit.
    }
  }

  if (!show) return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 px-4 py-2.5 text-sm text-amber-950 sm:px-8">
      <p>You&apos;re using a temporary password. You can keep it, or <Link href="/profile" className="font-semibold underline">choose your own</Link>.</p>
      <button onClick={dismiss} className="rounded border border-amber-300 px-2 py-0.5 text-xs">Dismiss</button>
    </div>
  );
}
