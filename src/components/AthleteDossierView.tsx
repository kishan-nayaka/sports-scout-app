import { FormEvent, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { AthleteDossier, CurrentUser } from '../types';
import { apiFetch } from '../lib/api';
import { MediaFrame } from './MediaFrame';
import { PerformanceCharts } from './PerformanceCharts';

interface AthleteDossierViewProps {
  dossier: AthleteDossier;
  currentUser: CurrentUser | null;
  onBack: () => void;
  onRefreshDossier: () => Promise<void>;
  onNavigateMessages: () => void;
}

export function AthleteDossierView({
  dossier,
  currentUser,
  onBack,
  onRefreshDossier,
  onNavigateMessages,
}: AthleteDossierViewProps) {
  const [selectedTrialIdx, setSelectedTrialIdx] = useState(0);
  const [requestNote, setRequestNote] = useState(
    `Namaste ${dossier.fullName.split(' ')[0]}, I reviewed your ${dossier.sport} trial metrics on Drona and would like to share upcoming academy evaluation details.`
  );
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [requestFeedback, setRequestFeedback] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const [dmBody, setDmBody] = useState('');
  const [dmSubmitting, setDmSubmitting] = useState(false);
  const [dmFeedback, setDmFeedback] = useState<string | null>(null);
  const [dmError, setDmError] = useState<string | null>(null);

  const activeTrial = dossier.trials[selectedTrialIdx] ?? dossier.trials[0] ?? null;

  async function handleRequestContactAccess(e: FormEvent) {
    e.preventDefault();
    setRequestSubmitting(true);
    setRequestError(null);
    setRequestFeedback(null);
    try {
      await apiFetch(`/api/athletes/${dossier.id}/request-access`, {
        method: 'POST',
        body: JSON.stringify({ message: requestNote }),
      });
      setRequestFeedback(
        'Contact access request sent. Once approved by the athlete, their protected details and Direct Messages will unlock.'
      );
      await onRefreshDossier();
    } catch (err: any) {
      setRequestError(err.message || 'Could not submit access request.');
    } finally {
      setRequestSubmitting(false);
    }
  }

  async function handleSendDirectMessage(e: FormEvent) {
    e.preventDefault();
    if (!dmBody.trim()) return;
    setDmSubmitting(true);
    setDmError(null);
    setDmFeedback(null);
    try {
      await apiFetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          athleteUserId: dossier.userId,
          body: dmBody.trim(),
        }),
      });
      setDmBody('');
      setDmFeedback('Direct message sent and archived in your Messages workspace.');
    } catch (err: any) {
      setDmError(err.message || 'Unable to send message.');
    } finally {
      setDmSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Talent Discovery</span>
        </button>
      </div>

      {/* Athlete Overview Header */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white border border-slate-200 rounded-xl overflow-hidden items-stretch">
        <div className="lg:col-span-5 min-h-[260px]">
          <MediaFrame
            src={dossier.coverImageUrl}
            alt={`${dossier.fullName} athletic profile`}
            fallbackLabel={dossier.fullName}
            className="w-full h-full"
            imgClassName="w-full h-full object-cover object-top"
          />
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-orange-700">
                {dossier.sport} · {dossier.position}
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold text-[#1B365D] mt-1">
                {dossier.fullName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 mt-1.5">
                <span>Age {dossier.age}</span>
                <span aria-hidden="true">·</span>
                <span>{dossier.region}</span>
                {dossier.heightCm ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{dossier.heightCm} cm</span>
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span>
                  Privacy:{' '}
                  {dossier.requireManualApproval
                    ? 'Manual Scout Approval Enabled'
                    : 'Open to Verified Same-Sport Scouts'}
                </span>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{dossier.bio}</p>

            {dossier.achievements.length > 0 ? (
              <div className="pt-3 border-t border-slate-100">
                <h2 className="text-xs font-semibold text-slate-900 mb-2">
                  Verified Benchmarks &amp; Milestones
                </h2>
                <ul className="space-y-1.5 text-sm text-slate-600">
                  {dossier.achievements.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-green-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* AI Video Analysis & Biomechanical Telemetry */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              AI Video Trial Evaluations
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Structured pose mechanics, speed-tempo output, and joint-angle benchmarks
            </p>
          </div>
          {dossier.trials.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
              {dossier.trials.map((trial, idx) => (
                <button
                  key={trial.id}
                  type="button"
                  onClick={() => setSelectedTrialIdx(idx)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    idx === selectedTrialIdx
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {trial.recordedDate} · {trial.drillType}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {activeTrial ? (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {activeTrial.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {activeTrial.drillType} · Recorded {activeTrial.recordedDate} ·{' '}
                  {activeTrial.metricsJson.analyzerModel}
                </p>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <span className="font-mono text-2xl font-semibold text-orange-700 tabular-nums">
                  {activeTrial.metricsJson.overallIndex.toFixed(1)}
                </span>
                <span className="block text-xs text-slate-500">Overall Scouting Index</span>
              </div>
            </div>

            <PerformanceCharts metrics={activeTrial.metricsJson} />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 bg-white border border-slate-200 rounded-xl p-6">
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-slate-900">
                  Biomechanical Summary &amp; Key Findings
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {activeTrial.metricsJson.summary}
                </p>
                <ul className="space-y-2 pt-2 border-t border-slate-100 text-sm text-slate-700">
                  {activeTrial.metricsJson.keyFindings.map((finding, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-xs text-orange-700 mt-0.5 shrink-0">
                        0{idx + 1}.
                      </span>
                      <span>{finding}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3 lg:border-l lg:border-slate-200 lg:pl-6">
                <h4 className="text-sm font-semibold text-slate-900">
                  Targeted Development Drills
                </h4>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  {activeTrial.metricsJson.recommendedDrills.map((drill, idx) => (
                    <li
                      key={idx}
                      className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg"
                    >
                      {drill}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
            No trial videos have been analyzed for this athlete yet.
          </div>
        )}
      </section>

      {/* Medals & Privacy-Protected Contact Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Medals & Certificates */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Medals &amp; Certificates
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {dossier.medals.length} recorded
            </span>
          </div>

          {dossier.medals.length === 0 ? (
            <p className="text-sm text-slate-500">No medals uploaded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {dossier.medals.map((medal) => (
                <div key={medal.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200/70 flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">{medal.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {medal.competition} · {medal.tier} ·{' '}
                      <span className="font-mono tabular-nums">{medal.year}</span>
                    </p>
                    {medal.certificateUrl ? (
                      <div className="mt-2.5 w-36 h-24 rounded-md overflow-hidden border border-slate-200">
                        <MediaFrame
                          src={medal.certificateUrl}
                          alt={`${medal.title} certificate`}
                          className="w-full h-full"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Strict RBAC Protected PII & Scout Contact Vault */}
        <div
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          data-testid="athlete-pii-panel"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Protected Contact &amp; PII Vault
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Strict RBAC isolation · Server-enforced access control
              </p>
            </div>
            {dossier.piiAccess.allowed ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-700 shrink-0">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Authorized Access
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 shrink-0">
                <Lock className="w-4 h-4" aria-hidden="true" />
                Protected
              </span>
            )}
          </div>

          {dossier.piiAccess.allowed && dossier.pii ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 p-4 bg-stone-50 border border-stone-200 rounded-lg text-sm">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-orange-700 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <span className="text-xs text-slate-500 block">Residential Address</span>
                    <span className="font-medium text-slate-900">{dossier.pii.fullAddress}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-orange-700 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <span className="text-xs text-slate-500 block">Direct Phone</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {dossier.pii.phoneNumber}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <UserCheck className="w-4 h-4 text-orange-700 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <span className="text-xs text-slate-500 block">Emergency Contact</span>
                    <span className="font-medium text-slate-900">
                      {dossier.pii.emergencyContactName}
                    </span>
                    <span className="font-mono text-xs text-slate-600 block tabular-nums">
                      {dossier.pii.emergencyContactPhone}
                    </span>
                  </div>
                </div>
              </div>

              {dossier.piiAccess.canDirectMessage && currentUser?.role === 'scout' ? (
                <form
                  onSubmit={handleSendDirectMessage}
                  className="space-y-3 pt-4 border-t border-slate-200"
                >
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="quick-dm-body"
                      className="text-xs font-semibold text-slate-900"
                    >
                      Initiate Direct Message to {dossier.fullName}
                    </label>
                    <button
                      type="button"
                      onClick={onNavigateMessages}
                      className="text-xs font-medium text-orange-700 hover:text-orange-900"
                    >
                      Open Messages Inbox
                    </button>
                  </div>
                  <textarea
                    id="quick-dm-body"
                    rows={3}
                    value={dmBody}
                    onChange={(e) => setDmBody(e.target.value)}
                    placeholder={`Write a scouting message regarding ${dossier.sport} opportunities...`}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-orange-600"
                  />
                  {dmError ? (
                    <p role="alert" className="text-xs text-red-700">
                      {dmError}
                    </p>
                  ) : null}
                  {dmFeedback ? (
                    <p className="text-xs text-green-700 font-medium">{dmFeedback}</p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={dmSubmitting || !dmBody.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-orange-700 hover:bg-orange-800 disabled:opacity-50 rounded-lg transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{dmSubmitting ? 'Sending...' : 'Send Direct Message'}</span>
                  </button>
                </form>
              ) : null}
            </div>
          ) : dossier.piiAccess.canRequestAccess ? (
            <form onSubmit={handleRequestContactAccess} className="space-y-4">
              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-lg text-sm text-amber-950 space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  Manual Athlete Approval Required
                </p>
                <p className="text-xs text-amber-900 leading-relaxed">
                  {dossier.fullName} requires individual approval before sharing residential
                  address, phone number, emergency contact, or enabling Direct Messages.
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="access-request-note" className="text-xs font-medium text-slate-700">
                  Introduction Note to Athlete
                </label>
                <textarea
                  id="access-request-note"
                  rows={3}
                  value={requestNote}
                  onChange={(e) => setRequestNote(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-orange-600"
                />
              </div>

              {requestError ? (
                <p role="alert" className="text-xs text-red-700">
                  {requestError}
                </p>
              ) : null}
              {requestFeedback ? (
                <p className="text-xs text-green-700 font-medium">{requestFeedback}</p>
              ) : null}

              <button
                type="submit"
                disabled={requestSubmitting}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-orange-700 hover:bg-orange-800 disabled:opacity-50 rounded-lg transition-colors"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>
                  {requestSubmitting ? 'Submitting Request...' : 'Request Contact Access'}
                </span>
              </button>
            </form>
          ) : dossier.piiAccess.reason === 'pending_approval' ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" aria-hidden="true" />
                Contact Access Pending Athlete Approval
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Your verified scout request has been delivered to {dossier.fullName}. Contact
                details and direct messaging will unlock automatically once approved in their
                Athlete Studio.
              </p>
            </div>
          ) : dossier.piiAccess.reason === 'scout_unverified' ? (
            <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-lg space-y-1.5">
              <p className="text-sm font-semibold text-amber-950 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700" aria-hidden="true" />
                Scout Verification Pending
              </p>
              <p className="text-xs text-amber-900 leading-relaxed">
                Your coaching license and academy ID are awaiting administrator approval. Only
                verified Authorized Scouts can view athlete PII or initiate direct messages.
              </p>
            </div>
          ) : (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-500" aria-hidden="true" />
                Restricted — Verified Same-Sport Scouts Only
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Home address, direct phone numbers, and emergency contacts are excluded from
                Guardian, public, and cross-sport API responses to safeguard athlete privacy.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
