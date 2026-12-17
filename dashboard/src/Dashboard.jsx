import React, { useMemo, useState } from 'react';
import { FiActivity as FiActivityIcon, FiArrowUpRight, FiDownload, FiFileText as FiFileTextIcon, FiFilter, FiMoreHorizontal, FiUsers as FiUsersIcon } from 'react-icons/fi';
import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import Sidebar from './Sidebar.jsx';

const stats = [
  { title: 'Total Projects', value: '12', change: '+12.5%', trend: 'up', icon: '◈', tint: 'plum' },
  { title: 'Active Tasks', value: '8', change: '+4.2%', trend: 'up', icon: '◷', tint: 'gold' },
  { title: 'Team Members', value: '5', change: '+2.0%', trend: 'up', icon: '♧', tint: 'sage' },
  { title: 'Total Revenue', value: '$2,480', change: '+8.1%', trend: 'up', icon: '＄', tint: 'rose' },
];

const series = {
  Report: [
    { month: 'Jan', value: 18 }, { month: 'Feb', value: 25 }, { month: 'Mar', value: 22 },
    { month: 'Apr', value: 34 }, { month: 'May', value: 31 }, { month: 'Jun', value: 43 },
    { month: 'Jul', value: 39 }, { month: 'Aug', value: 53 }, { month: 'Sep', value: 49 },
    { month: 'Oct', value: 63 }, { month: 'Nov', value: 58 }, { month: 'Dec', value: 74 },
  ],
  Overview: [
    { month: 'Jan', value: 24 }, { month: 'Feb', value: 28 }, { month: 'Mar', value: 26 }, { month: 'Apr', value: 39 }, { month: 'May', value: 35 }, { month: 'Jun', value: 46 }, { month: 'Jul', value: 43 }, { month: 'Aug', value: 55 }, { month: 'Sep', value: 52 }, { month: 'Oct', value: 67 }, { month: 'Nov', value: 62 }, { month: 'Dec', value: 78 },
  ],
  Trends: [
    { month: 'Jan', value: 14 }, { month: 'Feb', value: 19 }, { month: 'Mar', value: 24 }, { month: 'Apr', value: 21 }, { month: 'May', value: 33 }, { month: 'Jun', value: 38 }, { month: 'Jul', value: 35 }, { month: 'Aug', value: 47 }, { month: 'Sep', value: 51 }, { month: 'Oct', value: 57 }, { month: 'Nov', value: 64 }, { month: 'Dec', value: 72 },
  ],
  Benchmarks: [
    { month: 'Jan', value: 29 }, { month: 'Feb', value: 27 }, { month: 'Mar', value: 33 }, { month: 'Apr', value: 36 }, { month: 'May', value: 39 }, { month: 'Jun', value: 43 }, { month: 'Jul', value: 40 }, { month: 'Aug', value: 48 }, { month: 'Sep', value: 46 }, { month: 'Oct', value: 55 }, { month: 'Nov', value: 57 }, { month: 'Dec', value: 61 },
  ],
  Measure: [
    { month: 'Jan', value: 22 }, { month: 'Feb', value: 25 }, { month: 'Mar', value: 29 }, { month: 'Apr', value: 27 }, { month: 'May', value: 37 }, { month: 'Jun', value: 42 }, { month: 'Jul', value: 45 }, { month: 'Aug', value: 49 }, { month: 'Sep', value: 54 }, { month: 'Oct', value: 58 }, { month: 'Nov', value: 66 }, { month: 'Dec', value: 70 },
  ],
  Reduce: [
    { month: 'Jan', value: 65 }, { month: 'Feb', value: 61 }, { month: 'Mar', value: 63 }, { month: 'Apr', value: 56 }, { month: 'May', value: 52 }, { month: 'Jun', value: 54 }, { month: 'Jul', value: 46 }, { month: 'Aug', value: 43 }, { month: 'Sep', value: 40 }, { month: 'Oct', value: 35 }, { month: 'Nov', value: 31 }, { month: 'Dec', value: 28 },
  ],
};

const descriptions = {
  Report: 'A clear view of your climate impact and workspace performance.',
  Overview: 'Your workspace at a glance, with the metrics that matter most.',
  Trends: 'Track how your climate performance is changing over time.',
  Benchmarks: 'Compare your progress against your internal targets.',
  Measure: 'Monitor the activity and impact behind your projects.',
  Reduce: 'See the progress your team is making toward lower emissions.',
};

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const workspaceValue = payload.find((entry) => entry.dataKey === 'value')?.value;
  const targetValue = payload.find((entry) => entry.dataKey === 'target')?.value;
  return <div className="chart-tooltip"><span>{label} 2026</span><strong>{workspaceValue} <small>impact points</small></strong><span>Target: {targetValue}</span></div>;
}

export default function Dashboard() {
  const [active, setActive] = useState('Report');
  const [range, setRange] = useState('This year');
  const chartData = useMemo(
    () => (series[active] || series.Report).map((point) => ({ ...point, target: active === 'Reduce' ? 35 : 60 })),
    [active],
  );
  const title = active === 'Report' ? 'Workspace overview' : active;
  const description = descriptions[active] || `A quick look at your ${active.toLowerCase()} workspace.`;

  return (
    <div className="app-shell">
      <Sidebar active={active} onNavigate={setActive} />
      <main className="main-content">
        <header className="topbar"><div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{active}</strong></div><div className="top-actions"><button className="icon-button notification-button" aria-label="Notifications"><span className="notification-dot"/><FiMoreHorizontal /></button><div className="top-avatar">AP</div></div></header>
        <div className="dashboard-content">
          <section className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> MERLOT CLIMATE WORKSPACE</div><h1>{title}</h1><p>{description}</p></div><div className="heading-actions"><button className="button button-secondary" type="button" onClick={() => setRange(range === 'This year' ? 'Last 12 months' : 'This year')}><FiFilter />{range}<span className="button-chevron">⌄</span></button><button className="button button-primary" type="button" onClick={() => window.print()}><FiDownload /> Export report</button></div></section>

          <section className="stats-grid" aria-label="Workspace statistics">{stats.map((stat) => <article className="stat-card" key={stat.title}><div className={`stat-icon ${stat.tint}`} aria-hidden="true">{stat.icon}</div><button className="stat-more" aria-label={`${stat.title} options`}><FiMoreHorizontal /></button><p className="stat-title">{stat.title}</p><div className="stat-value-row"><strong className="stat-value">{stat.value}</strong><span className="stat-change"><FiArrowUpRight />{stat.change}</span></div><p className="stat-footnote">Compared to last month</p></article>)}</section>

          <section className="chart-card" aria-labelledby="impact-chart-title"><div className="chart-header"><div><div className="chart-title-line"><span className="chart-title-icon"><FiActivityIcon /></span><h2 id="impact-chart-title">{active === 'Reduce' ? 'Emissions reduction' : active === 'Benchmarks' ? 'Performance benchmark' : 'Impact over time'}</h2></div><p>Monthly workspace performance <span className="chart-period">· 2026</span></p></div><div className="chart-legend"><span className="legend-dot"/>Your workspace<span className="legend-dash"/>Target</div></div>
            <div className="chart-summary"><strong>{active === 'Reduce' ? '−18.4%' : '74.8'}<span>{active === 'Reduce' ? '' : ' pts'}</span></strong><span className="summary-change"><FiArrowUpRight /> 8.6%</span><small>vs. previous period</small></div>
            <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 14, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#eee8e9" strokeDasharray="3 5" />
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#938890', fontSize: 12 }} dy={12} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#a2989e', fontSize: 11 }} tickCount={5} />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#d7cbd0', strokeDasharray: '4 4' }} />
              <Line type="monotone" dataKey="target" name="Target" stroke="#c7b8be" strokeWidth={1.5} strokeDasharray="5 5" dot={false} activeDot={false} />
              <Line type="monotone" dataKey="value" name="Your workspace" stroke="#9d5369" strokeWidth={3} dot={false} activeDot={{ r: 5, fill: '#9d5369', stroke: '#fff', strokeWidth: 3 }} />
            </LineChart></ResponsiveContainer></div>
            <div className="chart-footer"><span><span className="live-dot"/>Updated just now</span><button type="button" onClick={() => setActive('Trends')}>View detailed trends <span aria-hidden="true">→</span></button></div>
          </section>
          <footer className="page-footer"><span>Merlot Climate Workspace</span><span>Data shown is sample workspace data</span></footer>
        </div>
      </main>
      <aside className="report-rail" aria-label="Report quick actions"><span className="rail-label">REPORT</span><button type="button" aria-label="Report overview" title="Report overview"><FiFileTextIcon /></button><button type="button" aria-label="Share report" title="Share report"><FiUsersIcon /></button><button type="button" aria-label="Report settings" title="Report settings"><FiMoreHorizontal /></button></aside>
    </div>
  );
}

