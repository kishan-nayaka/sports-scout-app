import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Upload,
  UserCheck,
  Video,
  XCircle,
} from 'lucide-react';
import type {
  AthleteDossier,
  CurrentUser,
  IncomingAccessRequest,
} from '../types';
import { SUPPORTED_SPORTS } from '../lib/accessControl';
import { apiFetch } from '../lib/api';
import { PerformanceCharts } from './PerformanceCharts';

interface AthleteStudioViewProps {
  currentUser: CurrentUser;
  ownDossier: AthleteDossier | null;
  onProfileUpdated: () => Promise<void>;
}

type StudioTab = 'profile' | 'requests' | 'medals' | 'ai-trials';

async function extractVideoFrameAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const objectUrl = URL.createObjectURL(file);
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(1, video.duration ? video.duration / 3 : 0);
      } catch {
        // Fallback to first frame
      }
    };

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxWidth = 720;
        const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode video frame. Try uploading an MP4/WebM clip or JPEG/PNG frame.'));
    };
  });
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read uploaded image file.'));
    reader.readAsDataURL(file);
  });
}

export function AthleteStudioView({
  currentUser,
  ownDossier,
  onProfileUpdated,
}: AthleteStudioViewProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('profile');

  // Profile + PII state
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [sport, setSport] = useState(ownDossier?.sport ?? 'Athletics');
  const [position, setPosition] = useState(ownDossier?.position ?? '');
  const [age, setAge] = useState(String(ownDossier?.age ?? 17));
  const [heightCm, setHeightCm] = useState(
    ownDossier?.heightCm ? String(ownDossier.heightCm) : ''
  );
  const [region, setRegion] = useState(ownDossier?.region ?? '');
  const [bio, setBio] = useState(ownDossier?.bio ?? '');
  const [achievementsText, setAchievementsText] = useState(
    (ownDossier?.achievements ?? []).join('\n')
  );
  const [requireManualApproval, setRequireManualApproval] = useState(
    ownDossier?.requireManualApproval ?? true
  );
  const [fullAddress, setFullAddress] = useState(ownDossier?.pii?.fullAddress ?? '');
  const [phoneNumber, setPhoneNumber] = useState(ownDossier?.pii?.phoneNumber ?? '');
  const [emergencyContactName, setEmergencyContactName] = useState(
    ownDossier?.pii?.emergencyContactName ?? ''
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    ownDossier?.pii?.emergencyContactPhone ?? ''
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Access requests state
  const [requests, setRequests] = useState<IncomingAccessRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [requestErr, setRequestErr] = useState<string | null>(null);

  // Medal form state
  const [medalTitle, setMedalTitle] = useState('');
  const [medalComp, setMedalComp] = useState('');
  const [medalTier, setMedalTier] = useState('Gold');
  const [medalYear, setMedalYear] = useState('2026');
  const [medalCertUrl, setMedalCertUrl] = useState<string>('');
  const [savingMedal, setSavingMedal] = useState(false);
  const [medalMsg, setMedalMsg] = useState<string | null>(null);
  const [medalErr, setMedalErr] = useState<string | null>(null);

  // AI Trial Analysis form state
  const [trialTitle, setTrialTitle] = useState('');
  const [drillType, setDrillType] = useState('100m Block Acceleration');
  const [trialNotes, setTrialNotes] = useState('');
  const [frameDataUrl, setFrameDataUrl] = useState<string>('');
  const [frameFileName, setFrameFileName] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisErr, setAnalysisErr] = useState<string | null>(null);
  const [analysisMsg, setAnalysisMsg] = useState<string | null>(null);

  useEffect(() => {
    setFullName(currentUser.fullName);
    if (ownDossier) {
      setSport(ownDossier.sport);
      setPosition(ownDossier.position);
      setAge(String(ownDossier.age));
      setHeightCm(ownDossier.heightCm ? String(ownDossier.heightCm) : '');
      setRegion(ownDossier.region);
      setBio(ownDossier.bio);
      setAchievementsText(ownDossier.achievements.join('\n'));
      setRequireManualApproval(ownDossier.requireManualApproval);
      if (ownDossier.pii) {
        setFullAddress(ownDossier.pii.fullAddress);
        setPhoneNumber(ownDossier.pii.phoneNumber);
        setEmergencyContactName(ownDossier.pii.emergencyContactName);
        setEmergencyContactPhone(ownDossier.pii.emergencyContactPhone);
      }
    }
  }, [currentUser, ownDossier]);

  async function loadAccessRequests() {
    if (!currentUser.athleteProfile) return;
    setLoadingRequests(true);
    setRequestErr(null);
    try {
      const res = await apiFetch<{ requests: IncomingAccessRequest[] }>(
        '/api/athlete/access-requests'
      );
      setRequests(res.requests);
    } catch (err: any) {
      setRequestErr(err.message || 'Failed to load access requests.');
    } finally {
      setLoadingRequests(false);
    }
  }

  useEffect(() => {
    loadAccessRequests();
  }, [currentUser.athleteProfile?.id, activeTab]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileErr(null);
    try {
      await apiFetch('/api/athlete/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          sport,
          position,
          age: Number(age),
          heightCm: heightCm ? Number(heightCm) : null,
          region,
          bio,
          achievements: achievementsText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean),
          requireManualApproval,
          fullAddress,
          phoneNumber,
          emergencyContactName,
          emergencyContactPhone,
        }),
      });
      setProfileMsg('Athlete profile, privacy rule, and PII vault saved.');
      await onProfileUpdated();
    } catch (err: any) {
      setProfileErr(err.message || 'Failed to save athlete profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleResolveRequest(requestId: number, status: 'approved' | 'rejected') {
    setRequestErr(null);
    try {
      await apiFetch(`/api/athlete/access-requests/${requestId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadAccessRequests();
    } catch (err: any) {
      setRequestErr(err.message || 'Failed to update scout request.');
    }
  }

  async function handleMedalFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMedalErr(null);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setMedalCertUrl(dataUrl);
    } catch (err: any) {
      setMedalErr(err.message);
    }
  }

  async function handleAddMedal(e: FormEvent) {
    e.preventDefault();
    setSavingMedal(true);
    setMedalMsg(null);
    setMedalErr(null);
    try {
      await apiFetch('/api/athlete/medals', {
        method: 'POST',
        body: JSON.stringify({
          title: medalTitle,
          competition: medalComp,
          tier: medalTier,
          year: Number(medalYear),
          certificateUrl: medalCertUrl || null,
        }),
      });
      setMedalTitle('');
      setMedalComp('');
      setMedalCertUrl('');
      setMedalMsg('Medal & certificate added to your public athletic profile.');
      await onProfileUpdated();
    } catch (err: any) {
      setMedalErr(err.message || 'Failed to add medal.');
    } finally {
      setSavingMedal(false);
    }
  }

  async function handleTrialMediaChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnalysisErr(null);
    setFrameFileName(file.name);
    try {
      if (file.type.startsWith('video/')) {
        const extracted = await extractVideoFrameAsDataUrl(file);
        setFrameDataUrl(extracted);
      } else if (file.type.startsWith('image/')) {
        const imgUrl = await readImageAsDataUrl(file);
        setFrameDataUrl(imgUrl);
      } else {
        setAnalysisErr('Upload a video clip (MP4/WebM) or keyframe image (JPEG/PNG/WebP).');
      }
    } catch (err: any) {
      setAnalysisErr(err.message || 'Unable to process uploaded media.');
    }
  }

  async function handleRunAiTrialAnalysis(e: FormEvent) {
    e.preventDefault();
    setAnalyzing(true);
    setAnalysisErr(null);
    setAnalysisMsg(null);
    try {
      await apiFetch('/api/athlete/trials/analyze', {
        method: 'POST',
        body: JSON.stringify({
          title: trialTitle,
          drillType,
          notes: trialNotes,
          frameDataUrl: frameDataUrl || undefined,
        }),
      });
      setTrialTitle('');
      setTrialNotes('');
      setFrameDataUrl('');
      setFrameFileName('');
      setAnalysisMsg('AI biomechanical evaluation complete and published to your dossier.');
      await onProfileUpdated();
    } catch (err: any) {
      setAnalysisErr(err.message || 'AI trial analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  }

  const pendingRequestCount = requests.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-orange-700">Drona Athlete Control Center</p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#1B365D] mt-0.5">
            Athlete Studio &amp; Privacy Vault
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage your public athletic resume, protected contact details, scout approvals,
            and AI trial evaluations.
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="Athlete Studio Sections"
        className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg w-fit"
      >
        {(
          [
            { id: 'profile', label: 'Profile & PII Vault' },
            {
              id: 'requests',
              label:
                pendingRequestCount > 0
                  ? `Scout Requests (${pendingRequestCount})`
                  : 'Scout Requests',
            },
            { id: 'medals', label: 'Medals & Certificates' },
            { id: 'ai-trials', label: 'AI Video Analysis' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Profile & PII Vault */}
      {activeTab === 'profile' ? (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Public Athletic Profile */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Public Athletic Profile
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Visible to Guardians and Verified Scouts within your sport
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="ath-name" className="text-xs font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="ath-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ath-sport" className="text-xs font-medium text-slate-700">
                    Sport Category
                  </label>
                  <select
                    id="ath-sport"
                    value={sport}
                    onChange={(e) => setSport(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-orange-600"
                  >
                    {SUPPORTED_SPORTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ath-position" className="text-xs font-medium text-slate-700">
                    Position / Discipline
                  </label>
                  <input
                    id="ath-position"
                    type="text"
                    required
                    placeholder="e.g. 100m Sprinter, Fast Bowler, Left Raider"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="ath-age" className="text-xs font-medium text-slate-700">
                      Age
                    </label>
                    <input
                      id="ath-age"
                      type="number"
                      min={12}
                      max={35}
                      required
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="ath-height" className="text-xs font-medium text-slate-700">
                      Height (cm)
                    </label>
                    <input
                      id="ath-height"
                      type="number"
                      min={120}
                      max={235}
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="ath-region" className="text-xs font-medium text-slate-700">
                    Public City / State (Non-PII)
                  </label>
                  <input
                    id="ath-region"
                    type="text"
                    required
                    placeholder="e.g. Pune, Maharashtra"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="ath-bio" className="text-xs font-medium text-slate-700">
                    Athletic Bio
                  </label>
                  <textarea
                    id="ath-bio"
                    rows={3}
                    required
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="ath-achievements"
                    className="text-xs font-medium text-slate-700"
                  >
                    Key Achievements (one per line)
                  </label>
                  <textarea
                    id="ath-achievements"
                    rows={3}
                    value={achievementsText}
                    onChange={(e) => setAchievementsText(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                  />
                </div>
              </div>
            </div>

            {/* Restricted PII Vault & Privacy Toggle */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Protected PII Vault
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Never exposed to Guardians or unverified accounts
                  </p>
                </div>
                <Lock className="w-4 h-4 text-orange-700 shrink-0 mt-1" aria-hidden="true" />
              </div>

              <div className="p-4 bg-stone-50 border border-stone-200 rounded-lg">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requireManualApproval}
                    onChange={(e) => setRequireManualApproval(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-orange-700 focus:ring-orange-600"
                  />
                  <div>
                    <span className="text-sm font-semibold text-slate-900 block">
                      Require manual approval for scout contact info
                    </span>
                    <span className="text-xs text-slate-600 leading-relaxed block mt-0.5">
                      When enabled, even verified same-sport scouts must submit an access
                      request and receive your explicit approval before viewing your PII.
                    </span>
                  </div>
                </label>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="pii-address" className="text-xs font-medium text-slate-700">
                    Full Residential Address
                  </label>
                  <input
                    id="pii-address"
                    type="text"
                    required
                    value={fullAddress}
                    onChange={(e) => setFullAddress(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="pii-phone" className="text-xs font-medium text-slate-700">
                    Direct Phone Number
                  </label>
                  <input
                    id="pii-phone"
                    type="tel"
                    required
                    placeholder="+91 98234 55109"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="pii-emergency-name"
                    className="text-xs font-medium text-slate-700"
                  >
                    Emergency Contact Name &amp; Relation
                  </label>
                  <input
                    id="pii-emergency-name"
                    type="text"
                    required
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="pii-emergency-phone"
                    className="text-xs font-medium text-slate-700"
                  >
                    Emergency Contact Phone
                  </label>
                  <input
                    id="pii-emergency-phone"
                    type="tel"
                    required
                    placeholder="+91 98234 55110"
                    value={emergencyContactPhone}
                    onChange={(e) => setEmergencyContactPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                  />
                </div>
              </div>
            </div>
          </div>

          {profileErr ? (
            <p role="alert" className="text-sm text-red-700">
              {profileErr}
            </p>
          ) : null}
          {profileMsg ? (
            <p className="text-sm font-medium text-green-700">{profileMsg}</p>
          ) : null}

          <div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 text-sm font-medium text-white bg-orange-700 hover:bg-orange-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              {savingProfile ? 'Saving Changes...' : 'Save Profile & Privacy Settings'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Tab 2: Incoming Scout Contact Access Requests */}
      {activeTab === 'requests' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Scout Contact Access Requests
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Approve or decline verified same-sport scouts requesting access to your protected
              PII vault and Direct Messages
            </p>
          </div>

          {requestErr ? (
            <p role="alert" className="text-sm text-red-700">
              {requestErr}
            </p>
          ) : null}

          {loadingRequests ? (
            <div className="h-32 bg-slate-50 rounded-lg animate-pulse" />
          ) : requests.length === 0 ? (
            <div className="p-8 text-center border border-slate-200 rounded-lg text-sm text-slate-500">
              No scouts have requested manual contact access yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="py-5 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span className="font-semibold text-slate-900 text-sm">
                        {req.scoutName}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-700 font-medium">{req.organization}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-slate-500">
                        License {req.licenseNumber}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Sports: {req.specializedSports.join(', ')} · Currently Training:{' '}
                      <span className="font-mono tabular-nums">{req.currentlyTrainingCount}</span>{' '}
                      · Total Trained:{' '}
                      <span className="font-mono tabular-nums">{req.totalTrainedCount}</span>
                    </p>
                    <p className="text-sm text-slate-700 pt-1">{req.message}</p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {req.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleResolveRequest(req.id, 'approved')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Approve Access</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveRequest(req.id, 'rejected')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Decline</span>
                        </button>
                      </>
                    ) : req.status === 'approved' ? (
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700">
                          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                          Approved
                        </span>
                        <button
                          type="button"
                          onClick={() => handleResolveRequest(req.id, 'rejected')}
                          className="text-xs text-slate-500 hover:text-red-700 underline"
                        >
                          Revoke
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-red-700">Declined</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Tab 3: Medals & Certificates */}
      {activeTab === 'medals' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddMedal}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">
              Add Medal or Certificate
            </h2>
            <div className="space-y-1.5">
              <label htmlFor="medal-title" className="text-xs font-medium text-slate-700">
                Award / Medal Title
              </label>
              <input
                id="medal-title"
                type="text"
                required
                placeholder="e.g. Khelo India U-19 100m — Gold"
                value={medalTitle}
                onChange={(e) => setMedalTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="medal-comp" className="text-xs font-medium text-slate-700">
                Competition / Meet
              </label>
              <input
                id="medal-comp"
                type="text"
                required
                placeholder="e.g. Maharashtra State Junior Athletics Meet"
                value={medalComp}
                onChange={(e) => setMedalComp(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="medal-tier" className="text-xs font-medium text-slate-700">
                  Tier
                </label>
                <select
                  id="medal-tier"
                  value={medalTier}
                  onChange={(e) => setMedalTier(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-orange-600"
                >
                  <option value="Gold">Gold</option>
                  <option value="Silver">Silver</option>
                  <option value="Bronze">Bronze</option>
                  <option value="Selection">Selection</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="medal-year" className="text-xs font-medium text-slate-700">
                  Year
                </label>
                <input
                  id="medal-year"
                  type="number"
                  min={2010}
                  max={2030}
                  required
                  value={medalYear}
                  onChange={(e) => setMedalYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="medal-file" className="text-xs font-medium text-slate-700">
                Certificate / Medal Photo (optional)
              </label>
              <input
                id="medal-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleMedalFileChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
              />
            </div>
            {medalErr ? (
              <p role="alert" className="text-xs text-red-700">
                {medalErr}
              </p>
            ) : null}
            {medalMsg ? (
              <p className="text-xs text-green-700 font-medium">{medalMsg}</p>
            ) : null}
            <button
              type="submit"
              disabled={savingMedal}
              className="w-full px-4 py-2.5 text-sm font-medium text-white bg-orange-700 hover:bg-orange-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              {savingMedal ? 'Saving Medal...' : 'Add Medal to Profile'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Recorded Medals ({ownDossier?.medals.length ?? 0})
            </h2>
            {!ownDossier || ownDossier.medals.length === 0 ? (
              <p className="text-sm text-slate-500">No medals added yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {ownDossier.medals.map((m) => (
                  <div key={m.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4 text-amber-700" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{m.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {m.competition} · {m.tier} ·{' '}
                        <span className="font-mono tabular-nums">{m.year}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Tab 4: AI Video Trial Analyzer */}
      {activeTab === 'ai-trials' ? (
        <div className="space-y-6">
          <form
            onSubmit={handleRunAiTrialAnalysis}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Submit Trial Video for AI Biomechanical Evaluation
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload a trial video clip (extracts keyframe automatically) or still action
                  frame alongside timing notes for Gemini Vision telemetry scoring.
                </p>
              </div>
              <Video className="w-5 h-5 text-orange-700 shrink-0" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="trial-title" className="text-xs font-medium text-slate-700">
                  Trial Title
                </label>
                <input
                  id="trial-title"
                  type="text"
                  required
                  placeholder="e.g. Khelo India West Zone 60m Acceleration Trial"
                  value={trialTitle}
                  onChange={(e) => setTrialTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="trial-drill" className="text-xs font-medium text-slate-700">
                  Drill Category
                </label>
                <input
                  id="trial-drill"
                  type="text"
                  required
                  placeholder="e.g. 100m Block Start, Fast Bowling Run-Up"
                  value={drillType}
                  onChange={(e) => setDrillType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="trial-notes" className="text-xs font-medium text-slate-700">
                  Timing Splits &amp; Technical Context
                </label>
                <textarea
                  id="trial-notes"
                  rows={3}
                  placeholder="Include electronic split times, camera angle (lateral/frontal), surface conditions, or focus areas..."
                  value={trialNotes}
                  onChange={(e) => setTrialNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
                />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <label htmlFor="trial-media" className="text-xs font-medium text-slate-700">
                  Trial Video or Keyframe Image (optional)
                </label>
                <label
                  htmlFor="trial-media"
                  className="flex items-center justify-center gap-2.5 p-5 border border-dashed border-slate-300 rounded-lg bg-stone-50/70 hover:bg-stone-50 cursor-pointer transition-colors"
                >
                  <Upload className="w-4 h-4 text-orange-700" aria-hidden="true" />
                  <span className="text-xs font-medium text-slate-700">
                    {frameFileName
                      ? `Loaded: ${frameFileName} (keyframe ready)`
                      : 'Select MP4/WebM trial clip or JPEG/PNG action frame'}
                  </span>
                </label>
                <input
                  id="trial-media"
                  type="file"
                  accept="video/mp4,video/webm,image/jpeg,image/png,image/webp"
                  onChange={handleTrialMediaChange}
                  className="sr-only"
                />
              </div>
            </div>

            {analysisErr ? (
              <p role="alert" className="text-sm text-red-700">
                {analysisErr}
              </p>
            ) : null}
            {analysisMsg ? (
              <p className="text-sm font-medium text-green-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {analysisMsg}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={analyzing || !currentUser.athleteProfile}
              className="px-5 py-2.5 text-sm font-medium text-white bg-orange-700 hover:bg-orange-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              {analyzing ? 'Analyzing Biomechanics...' : 'Run AI Performance Analysis'}
            </button>
          </form>

          {ownDossier && ownDossier.trials.length > 0 ? (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-slate-900">
                Latest Evaluated Trial — {ownDossier.trials[0].title}
              </h3>
              <PerformanceCharts metrics={ownDossier.trials[0].metricsJson} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
