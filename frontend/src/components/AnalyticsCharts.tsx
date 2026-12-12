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
import type { LSPProfile, ShipmentRecord } from "../types/sutra";

export function ShipmentThroughputChart({ shipments }: { shipments: ShipmentRecord[] }) {
  const stageMap = [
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
    <div className="card-elevated rounded-2xl bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">Corridor Milestone Distribution</h3>
          <p className="text-xs text-muted-light">Live stage progression vs. lane baseline</p>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-[#EEF2FF] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-lens">
          {shipments.length} Active
        </span>
      </div>
      <div className="mt-4 h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
            <defs>
              <linearGradient id="sutraZariFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#E2802A" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#E2802A" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5DEC9" vertical={false} />
            <XAxis
              dataKey="stage"
              interval={0}
              tick={{ fontSize: 11, fill: "#5C6478" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "#5C6478" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0D1426",
                border: "none",
                borderRadius: "10px",
                color: "#F7F2E8",
                fontSize: "12px",
              }}
            />
            <Area
              type="monotone"
              dataKey="baseline"
              name="Lane Baseline"
              stroke="#9AA4BE"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fill="none"
            />
            <Area
              type="monotone"
              dataKey="active"
              name="Active Shipments"
              stroke="#E2802A"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#sutraZariFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ExecutionCostDonut({
  deterministicPct,
  totalEvents,
  totalCostUsd,
}: {
  deterministicPct: number;
  totalEvents: number;
  totalCostUsd: number;
}) {
  const det = Math.max(0, Math.min(100, Math.round(deterministicPct)));
  const llm = Math.max(0, 100 - det);
  const data = [
    { name: "Deterministic ($0.000)", value: det || 1, color: "#0D9488" },
    { name: "Local Ollama (qwen2.5:7b)", value: llm, color: "#7C6CFF" },
  ];

  return (
    <div className="card-elevated rounded-2xl bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">Code-First AI Economics</h3>
          <p className="text-xs text-muted-light">
            {totalEvents} bus events · Total ${totalCostUsd.toFixed(3)}
          </p>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-[#E6FAF6] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0F766E]">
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
                innerRadius={46}
                outerRadius={66}
                paddingAngle={3}
                stroke="none"
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0D1426",
                  border: "none",
                  borderRadius: "10px",
                  color: "#F7F2E8",
                  fontSize: "12px",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0D9488]" />
            <div>
              <div className="font-medium text-ink">Deterministic Python</div>
              <div className="font-mono text-muted-light tabular-nums">{det}% · $0.000</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-lens" />
            <div>
              <div className="font-medium text-ink">Ollama qwen2.5:7b</div>
              <div className="font-mono text-muted-light tabular-nums">{llm}% · Local GPU</div>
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
    <div className="card-elevated rounded-2xl bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            Partner SLA Score vs. Quote-to-Invoice Variance %
          </h3>
          <p className="text-xs text-muted-light">
            Higher SLA + lower variance minimizes surprise destination surcharges
          </p>
        </div>
      </div>
      <div className="mt-4 h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5DEC9" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: "#5C6478" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="left"
              domain={[0, 100]}
              tick={{ fontSize: 11, fill: "#5C6478" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 5]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fontSize: 11, fill: "#E2802A" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0D1426",
                border: "none",
                borderRadius: "10px",
                color: "#F7F2E8",
                fontSize: "12px",
              }}
            />
            <Bar yAxisId="left" dataKey="sla" name="SLA Score" fill="#0D1426" radius={[4, 4, 0, 0]} />
            <Bar
              yAxisId="right"
              dataKey="variance"
              name="Quote Variance %"
              fill="#E2802A"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
