import { useState } from 'react';
import { LogOut, ShieldCheck, UserCheck, X } from 'lucide-react';
import type { CurrentUser } from '../types';
import type { UserRole } from '../lib/accessControl';

interface AuthRoleModalProps {
  isOpen: boolean;
  currentUser: CurrentUser | null;
  authMode: 'firebase' | 'demo' | 'anonymous';
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onSelectDemoPersona: (uid: string) => Promise<void>;
  onUpdateFirebaseRole: (role: UserRole, fullName: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

const DEMO_PERSONAS = [
  {
    uid: 'seed-guardian-rajesh',
    label: 'Guardian — Rajesh Sharma',
    detail: 'Public browsing across Indian sports · Zero PII access · Read-only showcase view',
  },
  {
    uid: 'seed-athlete-ananya',
    label: 'Athlete — Ananya Deshmukh (Athletics · Pune)',
    detail: 'Manage PII vault, manual approval toggle, incoming scout requests, medals & AI trials',
  },
  {
    uid: 'seed-scout-vikram',
    label: 'Authorized Scout — Coach Vikram Rathore',
    detail: 'SAI-verified for Athletics & Cricket · Same-sport roster, PII access & Direct Messages',
  },
  {
    uid: 'seed-scout-meera',
    label: 'Pending Scout — Coach Meera Menon (Badminton & Kabaddi)',
    detail: 'Awaiting Admin verification · Blocked from PII & DMs until verified',
  },
  {
    uid: 'seed-admin-priya',
    label: 'Compliance Admin — Priya Iyer (SAI)',
    detail: 'Approve or reject pending NIS/SAI scout credentials in the Admin Verification Queue',
  },
] as const;

export function AuthRoleModal({
  isOpen,
  currentUser,
  authMode,
  onClose,
  onGoogleSignIn,
  onSelectDemoPersona,
  onUpdateFirebaseRole,
  onSignOut,
}: AuthRoleModalProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    currentUser?.role ?? 'athlete'
  );
  const [displayName, setDisplayName] = useState(currentUser?.fullName ?? '');

  if (!isOpen) return null;

  async function runAction(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Authentication request failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-semibold text-slate-900">
              Account Access &amp; Role Verification
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sign in with Google or preview strict RBAC roles with signed server sessions
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {error ? (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800"
            >
              {error}
            </div>
          ) : null}

          {/* Firebase Google Sign-In Section */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">
              Firebase Google Authentication
            </h3>
            {authMode === 'firebase' && currentUser ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {currentUser.fullName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {currentUser.email} · Active role: {currentUser.role}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction(onSignOut)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <p className="text-xs font-medium text-slate-700">
                    Configure Your Platform Role
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      aria-label="Full Name"
                      placeholder="Full name"
                      value={displayName || currentUser.fullName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                    <select
                      aria-label="Select Role"
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                      className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="athlete">Athlete</option>
                      <option value="scout">Scout / Coach</option>
                      <option value="guardian">Guardian</option>
                      {currentUser.email.toLowerCase() === 'rcb450472@gmail.com' ? (
                        <option value="admin">Admin</option>
                      ) : null}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(() =>
                        onUpdateFirebaseRole(
                          selectedRole,
                          displayName || currentUser.fullName
                        )
                      )
                    }
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-orange-700 hover:bg-orange-800 rounded-lg"
                  >
                    Apply Role Selection
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(onGoogleSignIn)}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-white bg-[#1B365D] hover:bg-[#152B4A] disabled:opacity-50 rounded-lg transition-colors"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Continue with Google Account</span>
              </button>
            )}
          </div>

          {/* Interactive Role Preview Personas */}
          <div className="pt-5 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">
                Role Preview Personas (Server-Verified RBAC)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Switch between seeded Athlete, Scout, Guardian, and Admin personas to
                verify PII isolation, same-sport scoping, and approval workflows.
              </p>
            </div>

            <div className="space-y-2">
              {DEMO_PERSONAS.map((persona) => {
                const isActive = currentUser?.uid === persona.uid;
                return (
                  <button
                    key={persona.uid}
                    type="button"
                    disabled={busy}
                    onClick={() => runAction(() => onSelectDemoPersona(persona.uid))}
                    className={`w-full text-left p-3.5 rounded-lg border transition-colors flex items-start justify-between gap-3 ${
                      isActive
                        ? 'bg-orange-50/70 border-orange-600'
                        : 'bg-white border-slate-200 hover:bg-stone-50'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-slate-900">
                        {persona.label}
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {persona.detail}
                      </p>
                    </div>
                    {isActive ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-700 shrink-0 mt-0.5">
                        <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        Active
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
