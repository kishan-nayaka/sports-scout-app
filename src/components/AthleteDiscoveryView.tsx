import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Lock,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type { AthleteSummary, CurrentUser } from '../types';
import { SUPPORTED_SPORTS } from '../lib/accessControl';
import { MediaFrame } from './MediaFrame';

interface AthleteDiscoveryViewProps {
  athletes: AthleteSummary[];
  totalPlatformAthletes: number;
  scopedToSports: string[] | null;
  currentUser: CurrentUser | null;
  loading: boolean;
  error: string | null;
  onSelectAthlete: (athleteId: number) => void;
  onOpenRoleModal: () => void;
}

export function AthleteDiscoveryView({
  athletes,
  totalPlatformAthletes,
  scopedToSports,
  currentUser,
  loading,
  error,
  onSelectAthlete,
  onOpenRoleModal,
}: AthleteDiscoveryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSport, setSelectedSport] = useState<string>('All');
  const [minScore, setMinScore] = useState<number>(0);

  const availableSports = useMemo(() => {
    if (scopedToSports && scopedToSports.length > 0) {
      return scopedToSports;
    }
    return [...SUPPORTED_SPORTS];
  }, [scopedToSports]);

  const filteredAthletes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return athletes.filter((athlete) => {
      if (selectedSport !== 'All' && athlete.sport !== selectedSport) {
        return false;
      }
      if (minScore > 0 && (athlete.latestIndex ?? 0) < minScore) {
        return false;
      }
      if (q) {
        const hay = `${athlete.fullName} ${athlete.sport} ${athlete.position} ${athlete.region}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [athletes, searchQuery, selectedSport, minScore]);

  const avgIndex = useMemo(() => {
    const scored = athletes.filter((a) => typeof a.latestIndex === 'number');
    if (scored.length === 0) return null;
    const sum = scored.reduce((acc, a) => acc + (a.latestIndex ?? 0), 0);
    return (sum / scored.length).toFixed(1);
  }, [athletes]);

  const totalTrials = useMemo(
    () => athletes.reduce((acc, a) => acc + a.trialCount, 0),
    [athletes]
  );
  const totalMedals = useMemo(
    () => athletes.reduce((acc, a) => acc + a.medalCount, 0),
    [athletes]
  );

  return (
    <div className="space-y-6">
      {/* Editorial Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <p className="text-xs font-medium tracking-wide text-orange-700">
              <span className="font-devanagari font-semibold">द्रोण</span> · National Grassroots Talent Scouting
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1B365D] leading-tight [text-wrap:balance]">
              Discover India&apos;s emerging athletes through verified trial biomechanics
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              Review AI-evaluated trial kinematics, state and national medals, and verified
              SAI &amp; NIS coach portfolios. Personal athlete contact details remain strictly
              isolated and accessible only to authorized same-sport scouts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {currentUser?.role === 'scout' ? (
              <div className="text-xs text-slate-700 bg-stone-50 border border-stone-200 rounded-lg px-3.5 py-2 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-green-700 shrink-0" aria-hidden="true" />
                <span>
                  Same-sport discovery active for{' '}
                  <strong className="font-semibold text-slate-900">
                    {scopedToSports?.join(', ') || 'Registered Sports'}
                  </strong>
                  {' · '}
                  {currentUser.scoutProfile?.verificationStatus === 'verified'
                    ? 'Authorized Scout'
                    : 'Verification Pending'}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenRoleModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-orange-700 hover:bg-orange-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700"
              >
                <span>Switch Role or Sign In</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <span className="text-xs text-slate-500">
              {currentUser?.role === 'guardian' || !currentUser
                ? 'Guardian / Public view · Athlete PII strictly redacted'
                : currentUser.role === 'athlete'
                ? 'Athlete view · Manage your PII vault in Athlete Studio'
                : currentUser.role === 'admin'
                ? 'Admin view · Review pending scout credentials in Verification Queue'
                : ''}
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 min-h-[200px] lg:max-h-[260px]">
          <MediaFrame
            src="/src/assets/images/drona_hero_india_track_1795425395919.jpg"
            alt="Indian youth sprinter launching from starting blocks during morning national athletics scouting trials"
            fallbackLabel="Indian Athletics Trials"
            className="w-full h-full"
            imgClassName="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Full-Width 4-Column Metric Strip */}
      <section
        aria-label="Roster Overview Metrics"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
      >
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Visible Athletes</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {athletes.length}
            {scopedToSports ? (
              <span className="text-xs font-sans font-normal text-slate-500 ml-1.5">
                of {totalPlatformAthletes} total
              </span>
            ) : null}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">AI Evaluated Trials</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totalTrials}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Avg. Composite Index</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-orange-700 tabular-nums">
            {avgIndex ?? '—'}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Verified Medals Logged</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totalMedals}
          </p>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <section
        aria-label="Filter Athletes"
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-1"
      >
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setSelectedSport('All')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              selectedSport === 'All'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {scopedToSports ? 'All My Sports' : 'All Sports'}
          </button>
          {availableSports.map((sport) => (
            <button
              key={sport}
              type="button"
              onClick={() => setSelectedSport(sport)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedSport === sport
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {sport}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="athlete-search" className="sr-only">
              Search athletes by name, discipline, or region
            </label>
            <input
              id="athlete-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, sport, city or state..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-stone-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-600"
            />
          </div>

          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            <label htmlFor="min-score-filter" className="text-xs text-slate-600 whitespace-nowrap">
              Min Index
            </label>
            <select
              id="min-score-filter"
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="text-xs font-mono font-medium text-slate-900 bg-transparent focus:outline-none"
            >
              <option value={0}>Any</option>
              <option value={80}>80+</option>
              <option value={85}>85+</option>
              <option value={90}>90+</option>
            </select>
          </div>
        </div>
      </section>

      {/* Error State */}
      {error ? (
        <div
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        >
          {error}
        </div>
      ) : null}

      {/* Loading Skeletons */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
            >
              <div className="h-52 bg-slate-100" />
              <div className="p-5 space-y-3">
                <div className="h-5 bg-slate-100 rounded w-1/2" />
                <div className="h-4 bg-slate-100 rounded w-3/4" />
                <div className="h-12 bg-slate-100 rounded w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredAthletes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <h3 className="text-base font-semibold text-slate-900">
            No matching athletes found
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {scopedToSports
              ? `Your scout account is scoped strictly to ${scopedToSports.join(', ')}. Adjust your search or minimum index threshold to see eligible athletes.`
              : 'Try broadening your sport filter, search query, or minimum AI composite index.'}
          </p>
          {(searchQuery || selectedSport !== 'All' || minScore > 0) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedSport('All');
                setMinScore(0);
              }}
              className="mt-2 inline-flex items-center px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6" data-testid="athlete-roster-grid">
          {filteredAthletes.map((athlete) => (
            <article
              key={athlete.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
            >
              <div>
                <div className="relative h-52">
                  <MediaFrame
                    src={athlete.coverImageUrl}
                    alt={`${athlete.fullName} — ${athlete.sport} ${athlete.position}`}
                    fallbackLabel={`${athlete.fullName} · ${athlete.sport}`}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent p-4 flex items-end justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-semibold text-white leading-snug">
                        {athlete.fullName}
                      </h2>
                      <p className="text-xs text-slate-200">
                        {athlete.sport} · {athlete.position}
                      </p>
                    </div>
                    {athlete.latestIndex !== null ? (
                      <div className="text-right shrink-0">
                        <span className="font-mono text-lg font-semibold text-white tabular-nums">
                          {athlete.latestIndex.toFixed(1)}
                        </span>
                        <span className="block text-[11px] text-slate-200">
                          AI Index
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                    <span>Age {athlete.age}</span>
                    <span aria-hidden="true">·</span>
                    <span>{athlete.region}</span>
                    {athlete.heightCm ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{athlete.heightCm} cm</span>
                      </>
                    ) : null}
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                      <Award className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                      {athlete.medalCount} {athlete.medalCount === 1 ? 'medal' : 'medals'}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {athlete.bio}
                  </p>

                  {athlete.latestMetrics ? (
                    <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
                      <div>
                        <span className="text-slate-500 block">Speed/Tempo</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {athlete.latestMetrics.speedTempo}/100
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Mechanics</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {athlete.latestMetrics.formMechanics}/100
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Agility</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {athlete.latestMetrics.agilityBalance}/100
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  {athlete.requireManualApproval
                    ? 'Manual scout approval required'
                    : 'Open to verified same-sport scouts'}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectAthlete(athlete.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 hover:text-orange-900 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Inspect Dossier</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
