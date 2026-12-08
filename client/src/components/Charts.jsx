import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { STATUS_META } from '../lib/format';

// Chart palette: brand teal for primary series, amber for "open", slate for neutral.
const C = { primary: '#0d9488', secondary: '#f59e0b', muted: '#94a3b8', grid: '#e2e8f0' };
const STATUS_COLORS = {
  SUBMITTED: '#94a3b8',
  IN_REVIEW: '#3b82f6',
  ASSIGNED: '#6366f1',
  IN_PROGRESS: '#f59e0b',
  RESOLVED: '#10b981',
  REJECTED: '#f43f5e',
};
const axis = { fontSize: 12, fill: '#64748b' };

export function CategoryBars({ data, height = 300 }) {
  const SHORT = { TOILETS: 'Toilets', TRANSPORT: 'Transport', PARKS: 'Parks', GARBAGE: 'Garbage', OTHER: 'Other' };
  const rows = data.map((d) => ({ ...d, short: SHORT[d.category] || d.label.split(' ')[0] }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis dataKey="short" tick={axis} interval={0} angle={-30} textAnchor="end" height={50} />
        <YAxis tick={axis} allowDecimals={false} />
        <Tooltip labelFormatter={(_, p) => p?.[0]?.payload?.label} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar isAnimationActive={false} dataKey="resolved" name="Resolved" stackId="a" fill={C.primary} radius={[0, 0, 0, 0]} />
        <Bar isAnimationActive={false} dataKey="open" name="Open" stackId="a" fill={C.secondary} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendArea({ data, height = 260 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="gSub" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.secondary} stopOpacity={0.35} />
            <stop offset="100%" stopColor={C.secondary} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gRes" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.primary} stopOpacity={0.35} />
            <stop offset="100%" stopColor={C.primary} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis dataKey="date" tick={axis} tickFormatter={(d) => d.slice(5)} minTickGap={20} />
        <YAxis tick={axis} allowDecimals={false} />
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area isAnimationActive={false} type="monotone" dataKey="submitted" name="Submitted" stroke={C.secondary} fill="url(#gSub)" strokeWidth={2} />
        <Area isAnimationActive={false} type="monotone" dataKey="resolved" name="Resolved" stroke={C.primary} fill="url(#gRes)" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function StatusDonut({ data, height = 260 }) {
  const rows = data.filter((d) => d.count > 0).map((d) => ({ ...d, name: STATUS_META[d.status]?.label || d.status }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie isAnimationActive={false} data={rows} dataKey="count" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2}>
          {rows.map((r) => (
            <Cell key={r.status} fill={STATUS_COLORS[r.status]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function DepartmentBars({ data, height = 280 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 24, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke={C.grid} />
        <XAxis type="number" tick={axis} unit="h" />
        <YAxis type="category" dataKey="department" tick={axis} width={110} />
        <Tooltip formatter={(v) => [`${v ?? '—'} h`, 'Avg resolution']} />
        <Bar isAnimationActive={false} dataKey="avgResolutionHours" name="Avg resolution (h)" fill={C.primary} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
