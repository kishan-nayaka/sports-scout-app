import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Plus, ShieldAlert } from 'lucide-react';
import type { CurrentUser } from '../types';
import { SUPPORTED_SPORTS } from '../lib/accessControl';
import { apiFetch } from '../lib/api';

interface ScoutStudioViewProps {
  currentUser: CurrentUser;
  onUpdated: () => Promise<void>;
}

export function ScoutStudioView({ currentUser, onUpdated }: ScoutStudioViewProps) {
  const sp = currentUser.scoutProfile;

  const [fullName, setFullName] = useState(currentUser.fullName);
  const [organization, setOrganization] = useState(sp?.organization ?? '');
  const [specializedSports, setSpecializedSports] = useState<string[]>(
    sp?.specializedSports ?? ['Athletics']
  );
  const [licenseNumber, setLicenseNumber] = useState(sp?.licenseNumber ?? '');
  const [academyId, setAcademyId] = useState(sp?.academyId ?? '');
  const [credentialNotes, setCredentialNotes] = useState(sp?.credentialNotes ?? '');
  const [currentlyTrainingCount, setCurrentlyTrainingCount] = useState(
    String(sp?.currentlyTrainingCount ?? 0)
  );
  const [totalTrainedCount, setTotalTrainedCount] = useState(
    String(sp?.totalTrainedCount ?? 0)
  );
  const [region, setRegion] = useState(sp?.region ?? '');
  const [bio, setBio] = useState(sp?.bio ?? '');

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Add Showcase Session state
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionSport, setSessionSport] = useState(
    sp?.specializedSports?.[0] ?? 'Athletics'
  );
  const [sessionDate, setSessionDate] = useState('2026-11-15');
  const [sessionLocation, setSessionLocation] = useState('');
  const [athletesEvaluated, setAthletesEvaluated] = useState('32');
  const [athletesSelected, setAthletesSelected] = useState('6');
  const [featuredStudentName, setFeaturedStudentName] = useState('');
  const [featuredPerformance, setFeaturedPerformance] = useState('');
  const [sessionSummary, setSessionSummary] = useState('');
  const [savingSession, setSavingSession] = useState(false);
  const [sessionMsg, setSessionMsg] = useState<string | null>(null);
  const [sessionErr, setSessionErr] = useState<string | null>(null);

  useEffect(() => {
    setFullName(currentUser.fullName);
    if (sp) {
      setOrganization(sp.organization);
      setSpecializedSports(sp.specializedSports);
      setLicenseNumber(sp.licenseNumber);
      setAcademyId(sp.academyId);
      setCredentialNotes(sp.credentialNotes);
      setCurrentlyTrainingCount(String(sp.currentlyTrainingCount));
      setTotalTrainedCount(String(sp.totalTrainedCount));
      setRegion(sp.region);
      setBio(sp.bio);
      if (sp.specializedSports.length > 0) {
        setSessionSport(sp.specializedSports[0]);
      }
    }
  }, [currentUser, sp]);

  function toggleSport(sportName: string) {
    setSpecializedSports((prev) =>
      prev.includes(sportName)
        ? prev.filter((s) => s !== sportName)
        : [...prev, sportName]
    );
  }

  async function handleSaveScout(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileErr(null);
    try {
      await apiFetch('/api/scout/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          organization,
          specializedSports,
          licenseNumber,
          academyId,
          credentialNotes,
          currentlyTrainingCount: Number(currentlyTrainingCount),
          totalTrainedCount: Number(totalTrainedCount),
          region,
          bio,
        }),
      });
      setProfileMsg('Scout credentials and portfolio metrics updated.');
      await onUpdated();
    } catch (err: any) {
      setProfileErr(err.message || 'Failed to save scout profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePublishSession(e: FormEvent) {
    e.preventDefault();
    setSavingSession(true);
    setSessionMsg(null);
    setSessionErr(null);
    try {
      await apiFetch('/api/scout/sessions', {
        method: 'POST',
        body: JSON.stringify({
          title: sessionTitle,
          sport: sessionSport,
          sessionDate,
          location: sessionLocation,
          athletesEvaluated: Number(athletesEvaluated),
          athletesSelected: Number(athletesSelected),
          featuredStudentName,
          featuredPerformance,
          summary: sessionSummary,
        }),
      });
      setSessionTitle('');
      setSessionLocation('');
      setFeaturedStudentName('');
      setFeaturedPerformance('');
      setSessionSummary('');
      setSessionMsg('Selection campaign published to your public Scout Portfolio.');
      await onUpdated();
    } catch (err: any) {
      setSessionErr(err.message || 'Failed to publish selection session.');
    } finally {
      setSavingSession(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-orange-700">Drona Scout &amp; Coach Console</p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#1B365D] mt-0.5">
            Verification Credentials &amp; Showcase Portfolio
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Submit NIS, SAI, or federation coaching credentials for verification, track
            trained athlete counters, and publish past selection camps.
          </p>
        </div>

        <div className="shrink-0">
          {sp?.verificationStatus === 'verified' ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-700">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Authorized Scout
            </span>
          ) : sp?.verificationStatus === 'rejected' ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700">
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
              Credentials Declined
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700">
              <Clock className="w-4 h-4" aria-hidden="true" />
              Pending Admin Verification
            </span>
          )}
        </div>
      </div>

      {/* Credentials & Counters Form */}
      <form
        onSubmit={handleSaveScout}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Specialization, Credentials &amp; Training Counters
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Same-sport discovery strictly limits your athlete roster to the sports checked
            below.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="sc-name" className="text-xs font-medium text-slate-700">
              Coach / Scout Full Name
            </label>
            <input
              id="sc-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sc-org" className="text-xs font-medium text-slate-700">
              Academy / SAI / Club Organization
            </label>
            <input
              id="sc-org"
              type="text"
              required
              placeholder="e.g. SAI National Centre of Excellence, Patiala"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sc-license" className="text-xs font-medium text-slate-700">
              Coaching License Number
            </label>
            <input
              id="sc-license"
              type="text"
              required
              placeholder="e.g. NIS-PATIALA-L2-4410"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sc-academy-id" className="text-xs font-medium text-slate-700">
              Academy / Federation ID
            </label>
            <input
              id="sc-academy-id"
              type="text"
              required
              placeholder="e.g. SAI-NCOE-BLR-09"
              value={academyId}
              onChange={(e) => setAcademyId(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sc-region" className="text-xs font-medium text-slate-700">
              Primary City / State
            </label>
            <input
              id="sc-region"
              type="text"
              required
              placeholder="e.g. Bengaluru, Karnataka"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="sc-curr" className="text-xs font-medium text-slate-700">
                Currently Training
              </label>
              <input
                id="sc-curr"
                type="number"
                min={0}
                required
                value={currentlyTrainingCount}
                onChange={(e) => setCurrentlyTrainingCount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sc-total" className="text-xs font-medium text-slate-700">
                Total Trained
              </label>
              <input
                id="sc-total"
                type="number"
                min={0}
                required
                value={totalTrainedCount}
                onChange={(e) => setTotalTrainedCount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
              />
            </div>
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-slate-700">
            Registered Sport(s) of Specialization
          </legend>
          <div className="flex flex-wrap gap-3">
            {SUPPORTED_SPORTS.map((sportName) => {
              const checked = specializedSports.includes(sportName);
              return (
                <label
                  key={sportName}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-orange-50 border-orange-600 text-orange-950'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-stone-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSport(sportName)}
                    className="h-3.5 w-3.5 rounded text-orange-700"
                  />
                  <span>{sportName}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="sc-creds" className="text-xs font-medium text-slate-700">
              Verification Credential Notes
            </label>
            <textarea
              id="sc-creds"
              rows={3}
              required
              value={credentialNotes}
              onChange={(e) => setCredentialNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sc-bio" className="text-xs font-medium text-slate-700">
              Public Coaching Philosophy &amp; Bio
            </label>
            <textarea
              id="sc-bio"
              rows={3}
              required
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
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

        <button
          type="submit"
          disabled={savingProfile}
          className="px-5 py-2.5 text-sm font-medium text-white bg-orange-700 hover:bg-orange-800 disabled:opacity-50 rounded-lg transition-colors"
        >
          {savingProfile ? 'Saving Credentials...' : 'Save Scout Credentials & Portfolio'}
        </button>
      </form>

      {/* Publish Selection Session / Showcase Campaign */}
      <form
        onSubmit={handlePublishSession}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Publish Selection Session to Showcase Gallery
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Document past scouting camps and highlight student-athlete progression for
            athletes and guardians to review.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-1.5">
            <label htmlFor="sess-title" className="text-xs font-medium text-slate-700">
              Session / Campaign Title
            </label>
            <input
              id="sess-title"
              type="text"
              required
              placeholder="e.g. Khelo India West Zone Sprint & Pace Camp"
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sess-sport" className="text-xs font-medium text-slate-700">
              Sport
            </label>
            <select
              id="sess-sport"
              value={sessionSport}
              onChange={(e) => setSessionSport(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-orange-600"
            >
              {(specializedSports.length > 0 ? specializedSports : [...SUPPORTED_SPORTS]).map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                )
              )}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sess-date" className="text-xs font-medium text-slate-700">
              Session Date
            </label>
            <input
              id="sess-date"
              type="date"
              required
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sess-loc" className="text-xs font-medium text-slate-700">
              Venue &amp; City
            </label>
            <input
              id="sess-loc"
              type="text"
              required
              placeholder="e.g. Balewadi Sports Complex, Pune"
              value={sessionLocation}
              onChange={(e) => setSessionLocation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="sess-eval" className="text-xs font-medium text-slate-700">
                Evaluated
              </label>
              <input
                id="sess-eval"
                type="number"
                min={1}
                required
                value={athletesEvaluated}
                onChange={(e) => setAthletesEvaluated(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sess-sel" className="text-xs font-medium text-slate-700">
                Selected
              </label>
              <input
                id="sess-sel"
                type="number"
                min={0}
                required
                value={athletesSelected}
                onChange={(e) => setAthletesSelected(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sess-student" className="text-xs font-medium text-slate-700">
              Featured Student-Athlete
            </label>
            <input
              id="sess-student"
              type="text"
              required
              placeholder="e.g. Siddharth Patil (U-19 Athletics)"
              value={featuredStudentName}
              onChange={(e) => setFeaturedStudentName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="md:col-span-2 space-y-1.5">
            <label htmlFor="sess-perf" className="text-xs font-medium text-slate-700">
              Featured Performance Outcome
            </label>
            <input
              id="sess-perf"
              type="text"
              required
              placeholder="e.g. Dropped 100m electronic time by 0.24s and earned SAI NCOE camp selection."
              value={featuredPerformance}
              onChange={(e) => setFeaturedPerformance(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
          <div className="md:col-span-3 space-y-1.5">
            <label htmlFor="sess-sum" className="text-xs font-medium text-slate-700">
              Campaign Summary
            </label>
            <textarea
              id="sess-sum"
              rows={2}
              required
              value={sessionSummary}
              onChange={(e) => setSessionSummary(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-orange-600"
            />
          </div>
        </div>

        {sessionErr ? (
          <p role="alert" className="text-sm text-red-700">
            {sessionErr}
          </p>
        ) : null}
        {sessionMsg ? (
          <p className="text-sm font-medium text-green-700">{sessionMsg}</p>
        ) : null}

        <button
          type="submit"
          disabled={savingSession || !sp}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1B365D] hover:bg-[#152B4A] disabled:opacity-50 rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{savingSession ? 'Publishing...' : 'Publish Selection Campaign'}</span>
        </button>
      </form>
    </div>
  );
}
