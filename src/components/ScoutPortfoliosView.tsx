import { Calendar, CheckCircle2, MapPin, Users } from 'lucide-react';
import type { ScoutPortfolio } from '../types';
import { MediaFrame } from './MediaFrame';

interface ScoutPortfoliosViewProps {
  scouts: ScoutPortfolio[];
  loading: boolean;
  error: string | null;
}

export function ScoutPortfoliosView({
  scouts,
  loading,
  error,
}: ScoutPortfoliosViewProps) {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-orange-700">
          Verified NIS, SAI &amp; Federation Scouting Directory
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1B365D]">
          Authorized Scout Portfolios &amp; Selection Campaigns
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Inspect verified Indian coaching credentials, active roster counts, historical
          athletes trained, and documented selection trial outcomes across registered sports.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-6">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : scouts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No verified scout portfolios are published yet.
        </div>
      ) : (
        <div className="space-y-8">
          {scouts.map((scout) => (
            <article
              key={scout.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              {/* Scout Header & Required Counters */}
              <div className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-start justify-between gap-6 border-b border-slate-200">
                <div className="space-y-3 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-green-700">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Authorized Scout
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600 font-medium">
                      {scout.specializedSports.join(' / ')}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-500">{scout.region}</span>
                  </div>

                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">
                      {scout.fullName}
                    </h2>
                    <p className="text-sm font-medium text-slate-700 mt-0.5">
                      {scout.organization}
                    </p>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">{scout.bio}</p>

                  <p className="text-xs font-mono text-slate-500">
                    License {scout.licenseNumber} · Academy ID {scout.academyId}
                  </p>
                </div>

                {/* Required Portfolio Counters: Currently Training & Total Athletes Trained */}
                <div className="grid grid-cols-2 gap-4 lg:w-80 shrink-0 bg-slate-50 border border-slate-200 rounded-lg p-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      Currently Training
                    </p>
                    <p className="mt-1 font-mono text-3xl font-semibold text-orange-700 tabular-nums">
                      {scout.currentlyTrainingCount}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Active athletes</p>
                  </div>
                  <div className="border-l border-slate-200 pl-4">
                    <p className="text-xs font-medium text-slate-500">
                      Total Athletes Trained
                    </p>
                    <p className="mt-1 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                      {scout.totalTrainedCount}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Career placements</p>
                  </div>
                </div>
              </div>

              {/* Showcase Gallery of Past Selection Sessions & Featured Student Performances */}
              <div className="p-6 sm:p-8 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Selection Sessions &amp; Featured Student-Athlete Performances
                  </h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {scout.sessions.length}{' '}
                    {scout.sessions.length === 1 ? 'campaign' : 'campaigns'}
                  </span>
                </div>

                {scout.sessions.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No selection campaigns published yet for this scout.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {scout.sessions.map((session) => (
                      <div
                        key={session.id}
                        className="border border-slate-200 rounded-lg overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <div className="h-44">
                            <MediaFrame
                              src={session.imageUrl}
                              alt={`${session.title} selection session`}
                              fallbackLabel={session.title}
                              className="w-full h-full"
                            />
                          </div>
                          <div className="p-5 space-y-3">
                            <div>
                              <p className="text-xs font-medium text-orange-700">
                                {session.sport}
                              </p>
                              <h4 className="text-base font-semibold text-slate-900 mt-0.5">
                                {session.title}
                              </h4>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                                <span className="font-mono tabular-nums">
                                  {session.sessionDate}
                                </span>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                                {session.location}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-700">
                                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                                {session.athletesSelected}/{session.athletesEvaluated} selected
                              </span>
                            </div>

                            <p className="text-sm text-slate-600 leading-relaxed">
                              {session.summary}
                            </p>
                          </div>
                        </div>

                        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 space-y-1">
                          <p className="text-xs font-semibold text-slate-900">
                            Featured Performance · {session.featuredStudentName}
                          </p>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {session.featuredPerformance}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
