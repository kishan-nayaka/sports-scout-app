import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TrialAnalysisMetrics } from '../types';

interface PerformanceChartsProps {
  metrics: TrialAnalysisMetrics;
}

export function PerformanceCharts({ metrics }: PerformanceChartsProps) {
  const radarData = [
    { metric: 'Speed & Tempo', score: metrics.speedTempo, fullMark: 100 },
    { metric: 'Explosive Power', score: metrics.explosivePower, fullMark: 100 },
    { metric: 'Form Mechanics', score: metrics.formMechanics, fullMark: 100 },
    { metric: 'Agility & Balance', score: metrics.agilityBalance, fullMark: 100 },
    { metric: 'Consistency', score: metrics.consistency, fullMark: 100 },
  ];

  const barData = (metrics.jointAngles || []).map((j) => ({
    name: j.label,
    Athlete: j.value,
    Benchmark: j.benchmark,
    unit: j.unit,
  }));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <div className="border border-slate-200 rounded-lg bg-white p-5">
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              Biomechanical Profile Radar
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              5-axis AI trial evaluation (0–100 scale)
            </p>
          </div>
          <div className="text-right">
            <span className="font-mono text-xl font-semibold text-orange-700 tabular-nums">
              {metrics.overallIndex.toFixed(1)}
            </span>
            <span className="block text-[11px] text-slate-500">Composite Index</span>
          </div>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
              <PolarGrid stroke="#E5E2DC" />
              <PolarAngleAxis
                dataKey="metric"
                tick={{ fill: '#334155', fontSize: 11, fontWeight: 500 }}
              />
              <PolarRadiusAxis
                angle={30}
                domain={[0, 100]}
                tick={{ fill: '#94A3B8', fontSize: 10 }}
              />
              <Radar
                name="Athlete Score"
                dataKey="score"
                stroke="#C2410C"
                strokeWidth={2}
                fill="#EA580C"
                fillOpacity={0.22}
                isAnimationActive={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="border border-slate-200 rounded-lg bg-white p-5">
        <div className="mb-3">
          <h4 className="text-sm font-semibold text-slate-900">
            Kinematic Benchmarks Comparison
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Measured trial mechanics vs. national Khelo India / SAI youth benchmark
          </p>
        </div>
        {barData.length > 0 ? (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barData}
                margin={{ top: 10, right: 12, left: -12, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  interval={0}
                  angle={-12}
                  textAnchor="end"
                  height={48}
                />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E2DC',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '4px' }} />
                <Bar
                  dataKey="Athlete"
                  fill="#C2410C"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="Benchmark"
                  fill="#CBD5E1"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[260px] flex items-center justify-center text-sm text-slate-500">
            No joint-angle measurements recorded for this trial.
          </div>
        )}
      </div>
    </div>
  );
}
