import { NextResponse } from 'next/server';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { RESET_COOKIE, resetToken } from '@/lib/server/password-reset';
import { getMailer, mailFrom } from '@/lib/server/mailer';

const OTP_COOKIE = 'invite_email_otp';
const OTP_TTL_SECONDS = 10 * 60;

function hashOtp(email, otp) {
  return createHash('sha256').update(`${email}:${otp}`).digest('hex');
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request must be valid JSON.' }, { status: 400 });
  }
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  const { action, email, otp } = body;
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }
  if (action !== 'send' && action !== 'verify') return NextResponse.json({ error: 'Invalid OTP action.' }, { status: 400 });

  const transporter = getMailer();
  if (!transporter) return NextResponse.json({ error: 'Email verification is not configured. Please contact support.' }, { status: 503 });

  if (action === 'send') {
    const code = String(randomInt(100000, 1000000));
    try {
      await transporter.sendMail({
        from: mailFrom(),
        to: normalizedEmail,
        subject: 'Your Invitely verification code',
        text: `Your Invitely verification code is ${code}. It expires in 10 minutes.`,
      });
    } catch (cause) {
      console.error('[email-otp] SMTP send failed:', cause instanceof Error ? cause.message : 'unknown error');
      return NextResponse.json({ error: 'Unable to send the verification email. Please try again shortly.' }, { status: 502 });
    }
    const response = NextResponse.json({ success: true });
    response.cookies.set(OTP_COOKIE, `${normalizedEmail}:${hashOtp(normalizedEmail, code)}`, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: OTP_TTL_SECONDS,
    });
    return response;
  }

  if (typeof otp !== 'string' || !/^\d{6}$/.test(otp)) {
    return NextResponse.json({ error: 'Enter the 6-digit code from your email.' }, { status: 400 });
  }
  const stored = (await cookies()).get(OTP_COOKIE)?.value || '';
  const [storedEmail, storedHash] = stored.split(':');
  const expected = Buffer.from(storedHash || '');
  const actual = Buffer.from(hashOtp(normalizedEmail, otp));
  if (storedEmail !== normalizedEmail || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return NextResponse.json({ error: 'That code is incorrect or expired.' }, { status: 400 });
  }
  const response = NextResponse.json({ verified: true });
  response.cookies.delete(OTP_COOKIE);
  response.cookies.set(RESET_COOKIE, resetToken(normalizedEmail), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 600,
  });
  return response;
}
