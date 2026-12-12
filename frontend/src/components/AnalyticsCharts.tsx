import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { LSPProfile, ShipmentRecord } from "@contracts/frontend_types";

interface ThroughputProps {
  shipments: ShipmentRecord[];
}

export function ShipmentThroughputChart({ shipments }: ThroughputProps) {
  const stageMap: Array<{ key: string; label: string }> = [
    { key: "RFQ_SENT", label: "RFQ" },
    { key: "BOOKED", label: "Booked" },
    { key: "CARTING", label: "Carting" },
    { key: "CUSTOMS_FILED", label: "Customs" },
    { key: "LEO_GRANTED", label: "LEO" },
    { key: "GATE_IN", label: "Gate-In" },
    { key: "VESSEL_SAILED", label: "Sailed" },
  ];

  const data = stageMap.map(({ key, label }) => {
    const count = shipments.filter((s) => s.status === key).length;
    return {
      stage: label,
      active: count,
      baseline: key === "CUSTOMS_FILED" ? Math.max(2, count + 1) : Math.max(1, count),
    };
  });

  return (
    <div className="saas-card min-w-0 rounded-xl p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink">
            Corridor Milestone Distribution
          </h3>
          <p className="text-xs text-ink-muted">
            Live shipment stage progression vs. lane baseline
          </p>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-md bg-locked-surface px-2 py-0.5 font-mono text-[11px] font-medium text-locked">
          {shipments.length} Active
        </span>
      </div>
      <div className="mt-4 h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
            <defs>
              <linearGradient id="sutraBlueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis
              dataKey="stage"
              interval={0}
              tick={{ fontSize: 11, fill: "#64748B" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "#64748B" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0F172A",
                border: "none",
                borderRadius: "8px",
                color: "#F8FAFC",
                fontSize: "12px",
              }}
            />
            <Area
              type="monotone"
              dataKey="baseline"
              name="Lane Baseline"
              stroke="#94A3B8"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fill="none"
            />
            <Area
              type="monotone"
              dataKey="active"
              name="Active Shipments"
              stroke="#1D4ED8"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#sutraBlueFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

interface TelemetryDonutProps {
  deterministicPct: number;
  totalEvents: number;
  totalCostUsd: number;
}

export function ExecutionCostDonut({
  deterministicPct,
  totalEvents,
  totalCostUsd,
}: TelemetryDonutProps) {
  const det = Math.max(0, Math.min(100, Math.round(deterministicPct)));
  const llm = Math.max(0, 100 - det);
  const data = [
    { name: "Deterministic ($0.000)", value: det || 1, color: "#047857" },
    { name: "Local Ollama (qwen2.5:7b)", value: llm, color: "#1D4ED8" },
  ];

  return (
    <div className="saas-card rounded-xl p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            Code-First AI Economics
          </h3>
          <p className="text-xs text-ink-muted">
            {totalEvents} bus events · Total cost ${totalCostUsd.toFixed(3)}
          </p>
        </div>
        <span className="rounded-md bg-sighted-surface px-2 py-0.5 font-mono text-[11px] font-medium text-sighted">
          {det}% Free
        </span>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <div className="h-44 w-44 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                innerRadius={48}
                outerRadius={68}
                paddingAngle={3}
                stroke="none"
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0F172A",
                  border: "none",
                  borderRadius: "8px",
                  color: "#F8FAFC",
                  fontSize: "12px",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-sighted" />
            <div>
              <div className="font-medium text-ink">Deterministic Python</div>
              <div className="font-mono text-ink-muted tabular-nums">{det}% · $0.000</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-locked" />
            <div>
              <div className="font-medium text-ink">Ollama qwen2.5:7b</div>
              <div className="font-mono text-ink-muted tabular-nums">{llm}% · Local GPU</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LspVarianceChart({ lsps }: { lsps: LSPProfile[] }) {
  const data = lsps.slice(0, 6).map((l) => ({
    name: l.company_name.split(" ").slice(0, 2).join(" "),
    sla: l.avg_sla_score,
    variance: l.quote_variance_pct,
  }));

  return (
    <div className="saas-card rounded-xl p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            LSP SLA Score vs. Quote-to-Invoice Variance %
          </h3>
          <p className="text-xs text-ink-muted">
            Higher SLA + lower variance minimizes surprise destination surcharges
          </p>
        </div>
      </div>
      <div className="mt-4 h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: "#64748B" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="left"
              domain={[0, 100]}
              tick={{ fontSize: 11, fill: "#64748B" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 5]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fontSize: 11, fill: "#B45309" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0F172A",
                border: "none",
                borderRadius: "8px",
                color: "#F8FAFC",
                fontSize: "12px",
              }}
            />
            <Bar yAxisId="left" dataKey="sla" name="SLA Score" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
            <Bar
              yAxisId="right"
              dataKey="variance"
              name="Quote Variance %"
              fill="#B45309"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
