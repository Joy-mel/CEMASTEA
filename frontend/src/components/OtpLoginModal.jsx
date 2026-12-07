import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, MessageSquare, Shield, Compass, Building2, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

const DEMO_OTP = '482910';

const ROLE_OPTIONS = [
  {
    id: 'ranger',
    label: 'Field Ranger',
    subtitle: 'Verify alerts on patrol',
    defaultPhone: '712 884 210',
    icon: Compass,
  },
  {
    id: 'coordinator',
    label: 'Station Coordinator',
    subtitle: 'Dispatch & audit alerts',
    defaultPhone: '711 220 330',
    icon: Shield,
  },
  {
    id: 'ngo',
    label: 'NGO Officer',
    subtitle: 'EUDR checks & reports',
    defaultPhone: '720 991 100',
    icon: Building2,
  },
];

export function OtpLoginModal({ apiBase = null, onBack, onAuthenticated }) {
  const [step, setStep] = useState(1);
  const [role, setRole] = useState('ranger');
  const [phoneDigits, setPhoneDigits] = useState('712 884 210');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [sandboxHint, setSandboxHint] = useState(DEMO_OTP);
  const [countdown, setCountdown] = useState(60);
  const [error, setError] = useState('');
  const inputRefs = useRef([]);

  useEffect(() => {
    if (step !== 2 || countdown <= 0) return undefined;
    const timer = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [step, countdown]);

  const cleanPhone = phoneDigits.replace(/\s+/g, '');

  const handleSelectRole = (opt) => {
    setRole(opt.id);
    setPhoneDigits(opt.defaultPhone);
  };

  const handleSendCode = async (e) => {
    e.preventDefault();
    if (cleanPhone.length < 9) {
      setError('Enter a valid 9-digit Kenyan mobile number after +254.');
      return;
    }
    setError('');
    if (apiBase) {
      try {
        const res = await fetch(`${apiBase}/api/auth/send-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: `+254${cleanPhone}`, role }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.sandbox_hint) setSandboxHint(data.sandbox_hint);
        }
      } catch {
        // Fallback to sandbox hint
      }
    }
    setStep(2);
    setCountdown(60);
    setOtp(['', '', '', '', '', '']);
    setTimeout(() => inputRefs.current[0]?.focus(), 60);
  };

  const handleOtpChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    setError('');
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const entered = otp.join('');
    if (entered.length < 6) {
      setError('Enter all 6 verification digits.');
      return;
    }

    if (apiBase) {
      try {
        const res = await fetch(`${apiBase}/api/auth/verify-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: `+254${cleanPhone}`, code: entered, role }),
        });
        if (res.ok) {
          const user = await res.json();
          onAuthenticated(user);
          return;
        }
      } catch {
        // Fallback to local session
      }
    }

    const fallbackUsers = {
      ranger: {
        user_id: 'RNG-04',
        name: 'Ranger Kiprop',
        role: 'ranger',
        roleLabel: 'Field Ranger',
        station_or_org: 'Eastern Mau Station',
        sector: 'Njoro Sector',
      },
      coordinator: {
        user_id: 'CRD-01',
        name: 'Wanjiku Kamau',
        role: 'coordinator',
        roleLabel: 'Station Coordinator',
        station_or_org: 'Eastern Mau Station',
        sector: 'All Mau Sectors',
      },
      ngo: {
        user_id: 'NGO-02',
        name: 'Amina K.',
        role: 'ngo',
        roleLabel: 'NGO Officer',
        station_or_org: 'WWF-Kenya / Mau Agroforestry',
        sector: 'Eastern Mau Buffer',
      },
    };
    onAuthenticated({ ...fallbackUsers[role], phone: `+254 ${phoneDigits.trim()}` });
  };

  const fillDemoOtp = () => {
    setOtp((sandboxHint || DEMO_OTP).split(''));
    setError('');
  };

  return (
    <div className="topo-bg flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-4 w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-mau-deep"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to MauWatch Overview
        </button>
      </div>

      <div className="mb-5 flex flex-col items-center text-center">
        <BrandLogo />
        <p className="mt-2 text-xs font-medium text-slate-500">
          Passwordless access stamped to your verified role ID
        </p>
      </div>

      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-7">
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`rounded-lg py-2 transition ${
              step === 1 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            1. Phone Entry
          </button>
          <div
            className={`rounded-lg py-2 text-center transition ${
              step === 2 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            2. SMS Code
          </div>
        </div>

        {step === 1 ? (
          <form onSubmit={handleSendCode} className="mt-6">
            <h1 className="text-xl font-bold text-slate-900">Sign in with your phone</h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Choose your role so every action is logged under your verified station or NGO ID.
            </p>

            {/* 3 Clear Role Cards */}
            <div className="mt-4 space-y-2.5">
              {ROLE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = role === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectRole(opt)}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition ${
                      active
                        ? 'border-mau-emerald bg-emerald-50/70 text-mau-deep ring-1 ring-mau-emerald'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        active ? 'bg-white text-mau-deep shadow-sm' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold">{opt.label}</div>
                      <div className="text-[11px] text-slate-500">{opt.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-5">
              <label htmlFor="phone-input" className="block text-xs font-semibold text-slate-700">
                Kenyan Mobile Number
              </label>
              <div className="mt-2 flex overflow-hidden rounded-xl border border-slate-300 focus-within:border-mau-deep focus-within:ring-1 focus-within:ring-mau-deep">
                <span className="flex items-center border-r border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-600">
                  +254
                </span>
                <input
                  id="phone-input"
                  type="tel"
                  value={phoneDigits}
                  onChange={(e) => setPhoneDigits(e.target.value)}
                  placeholder="712 884 210"
                  className="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                Powered by Africa&apos;s Talking SMS Gateway
              </p>
            </div>

            {error && <p className="mt-3 text-xs font-medium text-red-600">{error}</p>}

            <button
              type="submit"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-mau-deep px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-mau-emerald"
            >
              <MessageSquare className="h-4 w-4" />
              Send SMS Code
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="mt-6">
            <h1 className="text-xl font-bold text-slate-900">Enter 6-digit SMS code</h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Sent to <span className="font-semibold text-slate-800">+254 {phoneDigits}</span> as{' '}
              <span className="font-semibold text-mau-deep">
                {ROLE_OPTIONS.find((r) => r.id === role)?.label}
              </span>
              .
            </p>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-mau-deep">
              <span>
                AT Sandbox Demo OTP:{' '}
                <strong className="font-mono tracking-wider">{sandboxHint || DEMO_OTP}</strong>
              </span>
              <button
                type="button"
                onClick={fillDemoOtp}
                className="font-semibold underline hover:text-mau-emerald"
              >
                Auto-fill
              </button>
            </div>

            <div className="mt-5 grid grid-cols-6 gap-2">
              {otp.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  className="h-12 rounded-xl border border-slate-300 text-center font-mono text-lg font-bold text-slate-900 outline-none transition focus:border-mau-deep focus:ring-2 focus:ring-emerald-200"
                />
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>
                {countdown > 0 ? `Resend available in ${countdown}s` : 'Code expired?'}
              </span>
              <button
                type="button"
                disabled={countdown > 0}
                onClick={() => setCountdown(60)}
                className="font-semibold text-mau-deep disabled:opacity-40"
              >
                Resend SMS
              </button>
            </div>

            {error && <p className="mt-3 text-xs font-medium text-red-600">{error}</p>}

            <button
              type="submit"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-mau-deep px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-mau-emerald"
            >
              <CheckCircle2 className="h-4 w-4" />
              Verify &amp; Enter Workspace
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
