import React, { useEffect, useRef, useState } from 'react';
import {
  FiActivity, FiBarChart2, FiCalendar, FiChevronDown, FiChevronLeft,
  FiChevronRight, FiCommand, FiFileText, FiGrid, FiHelpCircle, FiHome,
  FiInbox, FiLayers, FiMoreHorizontal, FiSearch, FiSettings,
  FiTrendingUp, FiUsers, FiZap
} from 'react-icons/fi';

const primary = [
  { label: 'Home', icon: FiHome },
  { label: 'Measure', icon: FiActivity },
];
const analyzeItems = [
  { label: 'Overview', icon: FiGrid },
  { label: 'Trends', icon: FiTrendingUp },
  { label: 'Benchmarks', icon: FiBarChart2 },
];
const secondary = [
  { label: 'Reduce', icon: FiLayers },
  { label: 'Report', icon: FiFileText, badge: '3' },
  { label: 'Team', icon: FiUsers },
  { label: 'Calendar', icon: FiCalendar },
  { label: 'Inbox', icon: FiInbox, badge: '5' },
];

export default function Sidebar({ active, onNavigate }) {
  const [collapsed, setCollapsed] = useState(false);
  const [analyzeOpen, setAnalyzeOpen] = useState(true);
  const [query, setQuery] = useState('');
  const searchRef = useRef(null);
  const matches = (label) => label.toLowerCase().includes(query.trim().toLowerCase());
  const analyzeMatches = matches('Analyze') || analyzeItems.some((item) => matches(item.label));

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCollapsed(false);
        requestAnimationFrame(() => searchRef.current?.focus());
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const link = ({ label, icon: Icon, badge }) => {
    if (!matches(label)) return null;
    const selected = active === label;
    return (
      <button key={label} type="button" className={`nav-link${selected ? ' active' : ''}`} onClick={() => onNavigate(label)} aria-current={selected ? 'page' : undefined} title={collapsed ? label : undefined}>
        <Icon className="nav-icon" aria-hidden="true" />
        {!collapsed && <><span className="nav-label">{label}</span>{badge && <span className={`nav-badge${selected ? ' badge-active' : ''}`}>{badge}</span>}{selected && <span className="active-rail" aria-hidden="true" />}</>}
      </button>
    );
  };

  return (
    <aside className={`sidebar${collapsed ? ' is-collapsed' : ''}`}>
      <div className="brand-row">
        <div className="brand-mark" aria-hidden="true"><FiCommand /></div>
        {!collapsed && <div className="brand-copy"><strong>Merlot</strong><span>CLIMATE WORKSPACE</span></div>}
        <button type="button" className="collapse-btn" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? <FiChevronRight /> : <FiChevronLeft />}</button>
      </div>

      {!collapsed && <label className="search-box"><FiSearch aria-hidden="true"/><input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" aria-label="Search navigation"/><kbd>⌘ K</kbd></label>}
      {collapsed && <button className="collapsed-search" type="button" onClick={() => { setCollapsed(false); requestAnimationFrame(() => searchRef.current?.focus()); }} aria-label="Search navigation" title="Search"><FiSearch /></button>}

      <nav className="navigation" aria-label="Main navigation">
        <p className="nav-caption">WORKSPACE</p>
        {primary.map(link)}
        {analyzeMatches && <>
          <button className={`nav-link analyze-trigger${analyzeItems.some((item) => item.label === active) ? ' parent-active' : ''}`} type="button" onClick={() => setAnalyzeOpen(!analyzeOpen)} aria-expanded={analyzeOpen} title={collapsed ? 'Analyze' : undefined}>
            <FiBarChart2 className="nav-icon" aria-hidden="true" />{!collapsed && <><span className="nav-label">Analyze</span><FiChevronDown className={`analyze-chevron${analyzeOpen ? ' open' : ''}`} /></>}
          </button>
          {(analyzeOpen || query.trim()) && !collapsed && <div className="subnav">{analyzeItems.map(link)}</div>}
        </>}
        <div className="nav-divider" />
        {secondary.map(link)}
      </nav>

      {!collapsed && <div className="sidebar-bottom">
        <section className="pro-card" aria-label="Plan usage">
          <div className="pro-heading"><span className="pro-icon"><FiZap /></span><span>Go Pro</span><span className="pro-percent">72%</span></div>
          <p>You’ve used 72% of your monthly insights.</p>
          <div className="usage-track" role="progressbar" aria-label="Monthly insights used" aria-valuenow="72" aria-valuemin="0" aria-valuemax="100"><span /></div>
          <button className="upgrade-btn" type="button" onClick={() => onNavigate('Upgrade')}>Upgrade plan <FiChevronRight /></button>
        </section>
        <div className="sidebar-tools"><button type="button" onClick={() => onNavigate('Help')}><FiHelpCircle/><span>Help center</span></button><button type="button" onClick={() => onNavigate('Settings')}><FiSettings/><span>Settings</span></button></div>
        <div className="profile-row"><div className="avatar">AP</div><div className="profile-info"><strong>Ava Patel</strong><span>ava@merlot.app</span></div><button className="profile-more" type="button" aria-label="Profile options"><FiMoreHorizontal /></button></div>
      </div>}
      {collapsed && <div className="collapsed-bottom"><button type="button" aria-label="Help center" title="Help center"><FiHelpCircle /></button><button type="button" aria-label="Settings" title="Settings"><FiSettings /></button><div className="avatar" title="Ava Patel">AP</div></div>}
    </aside>
  );
}
