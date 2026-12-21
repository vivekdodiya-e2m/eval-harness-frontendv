import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Legend,
} from 'recharts';
import type { EvaluationRun } from '@/types';

const axisStyle = { fontSize: 11, fill: 'currentColor' };

export function ScoreTrendChart({ runs }: { runs: EvaluationRun[] }) {
  const data = [...runs]
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .map((r) => ({
      name: r.id.replace('RUN-', ''),
      score: r.overallScore,
      judge: r.judgeScore,
      exact: r.exactMatchScore,
    }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -18 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.12} />
        <XAxis dataKey="name" tick={axisStyle} tickLine={false} className="text-gray-400" />
        <YAxis domain={[0, 100]} tick={axisStyle} tickLine={false} className="text-gray-400" />
        <Tooltip
          contentStyle={{ borderRadius: 8, fontSize: 12, border: '1px solid rgba(120,120,120,0.3)', background: 'rgba(15,23,42,0.92)', color: '#f1f5f9' }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line type="monotone" dataKey="score" name="Overall" stroke="#0d9488" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="judge" name="LLM judge" stroke="#0284c7" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 2" />
        <Line type="monotone" dataKey="exact" name="Exact match" stroke="#d97706" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 2" />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function PromptPerformanceChart({ runs, promptIds }: { runs: EvaluationRun[]; promptIds: string[] }) {
  const data = promptIds.map((pid) => {
    const rs = runs.filter((r) => r.promptVersionId === pid);
    return {
      name: `Prompt ${pid}`,
      avg: rs.length === 0 ? 0 : Math.round(rs.reduce((s, r) => s + r.overallScore, 0) / rs.length),
      runs: rs.length,
    };
  });
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -18 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.12} vertical={false} />
        <XAxis dataKey="name" tick={axisStyle} tickLine={false} className="text-gray-400" />
        <YAxis domain={[0, 100]} tick={axisStyle} tickLine={false} className="text-gray-400" />
        <Tooltip
          cursor={{ fill: 'currentColor', opacity: 0.06 }}
          contentStyle={{ borderRadius: 8, fontSize: 12, border: '1px solid rgba(120,120,120,0.3)', background: 'rgba(15,23,42,0.92)', color: '#f1f5f9' }}
        />
        <Bar dataKey="avg" name="Avg score" fill="#0d9488" radius={[6, 6, 0, 0]} maxBarSize={56} />
      </BarChart>
    </ResponsiveContainer>
  );
}
