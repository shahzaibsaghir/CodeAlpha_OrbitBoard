import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Layers3, ShieldCheck } from 'lucide-react';
import { api, setAuthToken } from '../lib/api';
import type { PublicUser } from '../types';
import { Avatar } from './Avatar';

interface AuthScreenProps {
  onAuthenticated: (user: PublicUser, token: string) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [demoUsers, setDemoUsers] = useState<PublicUser[]>([]);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);

  useEffect(() => {
    api
      .demoUsers()
      .then((res) => {
        if (res.enabled) setDemoUsers(res.users);
      })
      .catch(() => {
        setDemoUsers([]);
      });
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({ name, email, password, title });
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoLogin(userId: string) {
    setError('');
    setBusy(true);
    try {
      const res = await api.demoLogin(userId);
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to enter workspace.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen w-full bg-[#0B0D11] lg:grid-cols-[1.15fr_1fr]">
      {/* Left architectural brand stage */}
      <div className="relative hidden overflow-hidden border-r border-[#1F2533] lg:flex lg:flex-col lg:justify-between lg:p-12">
        {!backdropFailed ? (
          <img
            src="/src/assets/images/auth_orbit_backdrop_1797859200823.jpg"
            alt="OrbitBoard architectural orbital backdrop"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-80"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_35%_45%,rgba(91,124,250,0.14),transparent_55%),#0B0D11]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11] via-[#0B0D11]/45 to-[#0B0D11]/35" />

        <div className="relative z-10 flex items-center gap-2.5 text-[#EDF0F7]">
          <Layers3 className="h-5 w-5 text-[#5B7CFA]" strokeWidth={1.9} />
          <span className="font-display text-lg font-semibold tracking-tight">OrbitBoard</span>
        </div>

        <div className="relative z-10 max-w-lg space-y-5">
          <h1 className="font-display text-4xl font-semibold leading-[1.12] tracking-tight text-[#EDF0F7]">
            Spatial project execution for teams that ship together.
          </h1>
          <p className="text-[15px] leading-relaxed text-[#A8B2C5]">
            Plan across tilted 3D boards, structured lists, and release timelines. Monitor delivery
            blockers from the War Room overview with real-time WebSocket synchronization.
          </p>
          <div className="flex items-center gap-3 pt-2 text-xs text-[#8C96AA]">
            <span>3D spatial Kanban</span>
            <span aria-hidden="true">·</span>
            <span>War Room overview</span>
            <span aria-hidden="true">·</span>
            <span>Live multi-user sync</span>
          </div>
        </div>
      </div>

      {/* Right authentication panel */}
      <div className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-[420px] space-y-8 animate-panel-in">
          <div className="space-y-2">
            <div className="flex items-center gap-2 lg:hidden">
              <Layers3 className="h-5 w-5 text-[#5B7CFA]" strokeWidth={1.9} />
              <span className="font-display text-lg font-semibold">OrbitBoard</span>
            </div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#EDF0F7]">
              {mode === 'login' ? 'Sign in to workspace' : 'Create your account'}
            </h2>
            <p className="text-sm text-[#8C96AA]">
              {mode === 'login'
                ? 'Access Helios Labs boards, tasks, and live team threads.'
                : 'Join Helios Labs to collaborate across shared project boards.'}
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-lg border border-[#232938] bg-[#11141B] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-[#1D2330] text-[#EDF0F7]'
                  : 'text-[#8C96AA] hover:text-[#EDF0F7]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-[#1D2330] text-[#EDF0F7]'
                  : 'text-[#8C96AA] hover:text-[#EDF0F7]'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#9CA6BA]">Full name</span>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full rounded-lg border border-[#252C3C] bg-[#11141B] px-3 py-2.5 text-sm text-[#EDF0F7] placeholder:text-[#5C667B] focus:border-[#5B7CFA] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#9CA6BA]">Role title</span>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Engineer"
                    className="w-full rounded-lg border border-[#252C3C] bg-[#11141B] px-3 py-2.5 text-sm text-[#EDF0F7] placeholder:text-[#5C667B] focus:border-[#5B7CFA] focus:outline-none"
                  />
                </label>
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#9CA6BA]">Work email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.io"
                className="w-full rounded-lg border border-[#252C3C] bg-[#11141B] px-3 py-2.5 text-sm text-[#EDF0F7] placeholder:text-[#5C667B] focus:border-[#5B7CFA] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#9CA6BA]">Password</span>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full rounded-lg border border-[#252C3C] bg-[#11141B] px-3 py-2.5 text-sm text-[#EDF0F7] placeholder:text-[#5C667B] focus:border-[#5B7CFA] focus:outline-none"
              />
            </label>

            {error && (
              <p role="alert" className="rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#5B7CFA] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#708DFF] disabled:opacity-60"
            >
              <span>{mode === 'login' ? 'Sign in' : 'Create workspace account'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {demoUsers.length > 0 && (
            <div className="space-y-3 border-t border-[#1F2533] pt-6">
              <div className="flex items-center justify-between text-xs text-[#8C96AA]">
                <span>Quick workspace access</span>
                <span className="inline-flex items-center gap-1 text-[#6C768C]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Helios Labs
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {demoUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleDemoLogin(u.id)}
                    className="flex items-center gap-2.5 rounded-lg border border-[#232938] bg-[#11141B] px-3 py-2 text-left transition-colors hover:border-[#3A4560] hover:bg-[#161B26] disabled:opacity-60"
                  >
                    <Avatar name={u.name} src={u.avatarUrl} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#EDF0F7]">{u.name}</p>
                      <p className="truncate text-[11px] capitalize text-[#7C879E]">{u.role}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
