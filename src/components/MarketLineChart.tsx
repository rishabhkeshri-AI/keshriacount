import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatINR, type MarketSeriesPoint } from '../utils/finance';

export type MarketLineKey = 'netProfit' | 'sales' | 'expenses' | 'personal' | 'savings';

export interface MarketLineSeriesConfig {
  key: MarketLineKey;
  label: string;
  color: string;
  dashed?: boolean;
}

interface MarketLineChartProps {
  data: MarketSeriesPoint[];
  series: MarketLineSeriesConfig[];
  height?: number;
  highlightKey?: MarketLineKey;
  formatAxisTick?: (value: number) => string;
}

const DEFAULT_PRIMARY_BLUE = '#2b4999';

function formatCompactINR(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(safe);
}

interface RightBadgeProps {
  viewBox?: { x?: number; y?: number; width?: number; height?: number };
  value: number;
  color: string;
}

function RightAxisValueBadge({ viewBox, value, color }: RightBadgeProps) {
  if (!viewBox || typeof viewBox.y !== 'number' || typeof viewBox.x !== 'number') {
    return null;
  }
  const width = viewBox.width ?? 0;
  const x = viewBox.x + width + 2;
  const y = viewBox.y;
  const text = formatCompactINR(value);
  const pillWidth = Math.max(54, text.length * 7.4 + 12);

  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={0}
        y={-11}
        width={pillWidth}
        height={22}
        rx={2}
        fill={color}
      />
      <text
        x={pillWidth / 2}
        y={4}
        textAnchor="middle"
        fill="#ffffff"
        fontSize={11}
        fontWeight={600}
        fontFamily="JetBrains Mono, ui-monospace, monospace"
      >
        {text}
      </text>
    </g>
  );
}

export function MarketLineChart({
  data,
  series,
  height = 280,
  highlightKey,
  formatAxisTick = formatCompactINR,
}: MarketLineChartProps) {
  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-md border border-[#d6dae1] bg-[#f2f4f7] text-sm text-[#64748b]"
        style={{ height }}
      >
        No dated transactions recorded yet.
      </div>
    );
  }

  const activeKey = highlightKey ?? series[0]?.key ?? 'netProfit';
  const activeSeries = series.find((s) => s.key === activeKey) ?? series[0];
  const badgeColor = activeSeries?.color || DEFAULT_PRIMARY_BLUE;
  const latestPoint = data[data.length - 1];
  const latestValue = latestPoint ? latestPoint[activeKey] : 0;

  const allZero = data.every((point) =>
    series.every((s) => Number(point[s.key] ?? 0) === 0),
  );

  return (
    <div
      className="w-full rounded-md border border-[#d6dae1] bg-[#f3f5f8] p-2 sm:p-3"
      style={{ height }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 14, right: 14, left: 16, bottom: 14 }}
        >
          <CartesianGrid
            stroke="#d8dde6"
            strokeDasharray="0"
            strokeWidth={1}
          />

          <XAxis
            dataKey="shortLabel"
            tick={{
              fill: '#334155',
              fontSize: 11,
              fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            }}
            axisLine={{ stroke: '#475569', strokeWidth: 1.25 }}
            tickLine={{ stroke: '#475569', strokeWidth: 1.25 }}
            tickSize={5}
            interval="preserveStartEnd"
            minTickGap={18}
          />

          <YAxis
            orientation="right"
            domain={allZero ? [0, 1000] : ['auto', 'auto']}
            ticks={allZero ? [0, 250, 500, 750, 1000] : undefined}
            tickFormatter={formatAxisTick}
            tick={{
              fill: '#334155',
              fontSize: 11,
              fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            }}
            axisLine={{ stroke: '#475569', strokeWidth: 1.25 }}
            tickLine={{ stroke: '#475569', strokeWidth: 1.25 }}
            tickSize={5}
            width={60}
          />

          <Tooltip
            cursor={{ stroke: '#475569', strokeWidth: 1, strokeDasharray: '3 3' }}
            labelFormatter={(_label, payload) => {
              const row = payload?.[0]?.payload as MarketSeriesPoint | undefined;
              return row?.label || '';
            }}
            formatter={(value, name) => [formatINR(Number(value)), String(name)]}
            contentStyle={{
              backgroundColor: '#ffffff',
              borderColor: '#cbd5e1',
              borderRadius: '4px',
              boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
              fontFamily: 'DM Sans, sans-serif',
              fontSize: '12px',
              color: '#0f172a',
            }}
            labelStyle={{
              fontFamily: 'JetBrains Mono, ui-monospace, monospace',
              fontSize: '11px',
              color: '#475569',
              marginBottom: '4px',
            }}
          />

          {series.map((s) => (
            <Line
              key={s.key}
              type="linear"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={s.key === activeKey ? 2 : 1.75}
              strokeDasharray={s.dashed ? '4 3' : undefined}
              dot={false}
              activeDot={{ r: 4, fill: s.color, stroke: '#ffffff', strokeWidth: 1.5 }}
              isAnimationActive={false}
            />
          ))}

          {series.length === 1 && (
            <ReferenceLine
              y={latestValue}
              stroke={badgeColor}
              strokeWidth={0.75}
              strokeDasharray="2 3"
              strokeOpacity={0.55}
              label={
                <RightAxisValueBadge value={latestValue} color={badgeColor} />
              }
            />
          )}

          {series.length > 1 && (
            <ReferenceLine
              y={latestValue}
              stroke="transparent"
              label={
                <RightAxisValueBadge value={latestValue} color={badgeColor} />
              }
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
