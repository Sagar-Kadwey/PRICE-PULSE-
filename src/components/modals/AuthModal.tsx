import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, UserCheck, UserPlus } from 'lucide-react';
import { Button, Modal, Tabs } from '../ui/Primitives';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'member';
}

export interface AuthStatusInfo {
  envAdminConfigured: boolean;
  adminClaimed: boolean;
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  authStatus: AuthStatusInfo;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onOpenLegalDoc: (doc: 'privacy' | 'terms') => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  authStatus,
  onAuthSuccess,
  onOpenLegalDoc,
}) => {
  const needsOwnerClaim = !authStatus.envAdminConfigured && !authStatus.adminClaimed;
  const [mode, setMode] = useState<'login' | 'setup' | 'register'>(
    needsOwnerClaim ? 'setup' : 'login'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(needsOwnerClaim ? 'setup' : 'login');
      setError(null);
      setPassword('');
      setConsentAccepted(false);
    }
  }, [open, needsOwnerClaim]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint =
        mode === 'setup'
          ? '/api/auth/setup'
          : mode === 'register'
          ? '/api/auth/register'
          : '/api/auth/login';

      const body =
        mode === 'login'
          ? { email: email.trim(), password }
          : { name: name.trim(), email: email.trim(), password, consentAccepted };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not sign in. Please check your details.');
        return;
      }
      if (data.token && data.user) {
        onAuthSuccess(data.token, data.user);
        onClose();
      }
    } catch {
      setError('Network error while connecting to the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const tabItems = [
    ...(needsOwnerClaim ? [{ id: 'setup', label: 'Claim Owner Admin' }] : []),
    { id: 'login', label: 'Sign In' },
    { id: 'register', label: 'Member Sign Up' },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        mode === 'setup'
          ? 'Set Up Store Owner Account'
          : mode === 'register'
          ? 'Create Team Member Account'
          : 'Sign In to Price Pulse'
      }
      subtitle="Passwords are salted and hashed on the server. Session tokens stay in memory only and are never saved in localStorage."
    >
      <div className="space-y-5">
        <Tabs
          items={tabItems}
          activeId={mode}
          onChange={(id) => {
            setMode(id as 'login' | 'setup' | 'register');
            setError(null);
          }}
        />

        {mode === 'setup' && (
          <div className="p-3.5 rounded-2xl bg-olive/15 text-xs text-dark-forest leading-relaxed flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-deep-teal shrink-0 mt-0.5" />
            <span>
              <strong>First-run owner claim:</strong> No admin passcode is configured yet. Create
              the first owner account below to unlock admin security controls and AI endpoints. This
              setup locks permanently once claimed.
            </span>
          </div>
        )}

        {mode === 'login' && authStatus.envAdminConfigured && (
          <div className="p-3.5 rounded-2xl bg-cream text-xs text-dark-forest/80 leading-relaxed">
            Sign in with your email and either your registered password or your server-configured{' '}
            <strong>ADMIN_PASSCODE</strong>.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode !== 'login' && (
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Your Name *</span>
              <input
                type="text"
                required
                maxLength={80}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/20 px-4 py-2.5 text-sm text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
              />
            </label>
          )}

          <label className="block">
            <span className="text-xs font-bold text-dark-forest">Work Email *</span>
            <input
              type="email"
              required
              maxLength={120}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@yourstore.in"
              className="mt-1 w-full rounded-full bg-cream border border-deep-teal/20 px-4 py-2.5 text-sm text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-dark-forest">
              {mode === 'login' ? 'Password or Admin Passcode *' : 'Create Strong Password *'}
            </span>
            <input
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters with letters & numbers"
              className="mt-1 w-full rounded-full bg-cream border border-deep-teal/20 px-4 py-2.5 text-sm text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
            />
          </label>

          {/* Explicit DPDP Act Consent Checkbox (only on account creation; never pre-checked) */}
          {mode !== 'login' && (
            <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-cream text-xs text-dark-forest/85 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                required
                className="mt-0.5 w-4 h-4 accent-deep-teal shrink-0"
              />
              <span className="leading-relaxed">
                I agree to the{' '}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLegalDoc('privacy');
                  }}
                  className="underline font-bold text-deep-teal cursor-pointer"
                >
                  Privacy Policy (DPDP Act)
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLegalDoc('terms');
                  }}
                  className="underline font-bold text-deep-teal cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>
                . We only collect your name and email for sign-in access.
              </span>
            </label>
          )}

          {error && (
            <p
              role="alert"
              className="p-3 rounded-2xl bg-danger/10 text-danger text-xs font-bold"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={loading || (mode !== 'login' && !consentAccepted)}
              leftIcon={
                mode === 'setup' ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : mode === 'register' ? (
                  <UserPlus className="w-4 h-4" />
                ) : (
                  <Lock className="w-4 h-4" />
                )
              }
            >
              {loading
                ? 'Verifying...'
                : mode === 'setup'
                ? 'Claim Owner Account'
                : mode === 'register'
                ? 'Create Member Account'
                : 'Sign In'}
            </Button>
          </div>
        </form>

        <div className="pt-3 border-t border-light-grey flex items-center gap-2 text-[11px] text-dark-forest/70">
          <UserCheck className="w-3.5 h-3.5 text-emerald-brand shrink-0" />
          <span>
            Role protection: Self-registration always grants standard Member access only. Admin
            security routes strictly require an Owner/Admin session.
          </span>
        </div>
      </div>
    </Modal>
  );
};
