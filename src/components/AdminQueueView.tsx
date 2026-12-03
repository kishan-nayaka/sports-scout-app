import { useState } from 'react';
import { CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';
import type { ScoutPortfolio } from '../types';
import { apiFetch } from '../lib/api';

interface AdminQueueViewProps {
  scouts: ScoutPortfolio[];
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
}

export function AdminQueueView({
  scouts,
  loading,
  error,
  onRefresh,
}: AdminQueueViewProps) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  async function handleVerify(
    scoutProfileId: number,
    status: 'verified' | 'rejected' | 'pending'
  ) {
    setBusyId(scoutProfileId);
    setActionErr(null);
    try {
      await apiFetch(`/api/admin/scouts/${scoutProfileId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await onRefresh();
    } catch (err: any) {
      setActionErr(err.message || 'Failed to update scout verification.');
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = scouts.filter((s) => s.verificationStatus === 'pending').length;
  const verifiedCount = scouts.filter((s) => s.verificationStatus === 'verified').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-orange-700">Drona Compliance &amp; RBAC</p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#1B365D] mt-0.5">
            Scout Credential Verification Queue
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Audit submitted NIS, SAI, BCCI, and federation coaching credentials before granting
            same-sport athlete PII and direct messaging privileges.
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs text-slate-600 shrink-0">
          <span>
            Pending:{' '}
            <strong className="font-mono text-amber-700 tabular-nums">{pendingCount}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Verified:{' '}
            <strong className="font-mono text-green-700 tabular-nums">{verifiedCount}</strong>
          </span>
        </div>
      </div>

      {error || actionErr ? (
        <div
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        >
          {error || actionErr}
        </div>
      ) : null}

      {loading ? (
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="divide-y divide-slate-200">
            {scouts.map((scout) => (
              <div
                key={scout.id}
                className="p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-6"
              >
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className="text-base font-semibold text-slate-900">
                      {scout.fullName}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700">{scout.organization}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    {scout.verificationStatus === 'verified' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-green-700">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Authorized Scout
                      </span>
                    ) : scout.verificationStatus === 'rejected' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Rejected
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Pending Verification
                      </span>
                    )}
                  </div>

                  <p className="text-xs font-mono text-slate-600">
                    Sports: {scout.specializedSports.join(', ')} · License {scout.licenseNumber}{' '}
                    · Academy ID {scout.academyId} · {scout.region}
                  </p>

                  <p className="text-sm text-slate-600 leading-relaxed">
                    {scout.credentialNotes}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {scout.verificationStatus !== 'verified' ? (
                    <button
                      type="button"
                      disabled={busyId === scout.id}
                      onClick={() => handleVerify(scout.id, 'verified')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Approve {scout.fullName}</span>
                    </button>
                  ) : null}
                  {scout.verificationStatus !== 'rejected' ? (
                    <button
                      type="button"
                      disabled={busyId === scout.id}
                      onClick={() => handleVerify(scout.id, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {scout.verificationStatus === 'verified' ? 'Revoke' : 'Reject'}
                      </span>
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
