import {
  AlertTriangle, Archive, ArrowRight, CheckCircle2, History, Inbox, Loader, Tags, Timer,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import CardHeader from '../components/CardHeader.jsx';
import { OverdueClaims, WaitingClaims } from '../components/DashboardClaims.jsx';
import { ClaimsByStatus, RecentActivity, TeamWorkload } from '../components/DashboardPanels.jsx';
import { CountChip, Empty, card } from '../components/DashboardParts.jsx';
import KpiStrip from '../components/KpiStrip.jsx';
import t, { categoryName } from '../i18n/index.js';
import { averageText, fullDateTime } from '../services/format.js';
import { useApi } from '../services/useApi.js';

const d = t.dashboard;

// Colours for the category bars and the status bar (brand first, then the artifact's accent colours).
const PALETTE = ['#0A3ECC', '#3949C8', '#00838F', '#E37400', '#137333', '#C5221F', '#80868B'];
const STATUS = [
  { key: 'new', color: '#0A3ECC' },
  { key: 'in_progress', color: '#F29900' },
  { key: 'resolved', color: '#1E8E3E' },
  { key: 'closed', color: '#9AA0A6' },
];

function greeting(name) {
  const hour = new Date().getHours();
  if (hour < 11) return d.greeting.morning(name);
  if (hour < 18) return d.greeting.afternoon(name);
  return d.greeting.evening(name);
}

export default function Dashboard() {
  const api = useApi();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setError('');
    api('/dashboard').then(setData).catch(() => setError(d.loadFailed));
  }, [api, reload]);

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="m-0 text-[13px] font-bold text-brand">{user ? greeting(user.name) : d.title}</p>
        <h1 className="text-2xl leading-[1.4] font-bold">{d.title}</h1>
        <p className="mt-1 text-sm text-ink-2">
          {data
            ? <>{d.subtitle(fullDateTime(data.generated_at))}<span className="hidden md:inline"> · {d.summary(data.counts.new + data.counts.in_progress, data.counts.overdue, data.waiting_for_assignment)}</span></>
            : d.subtitleLoading}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 w-full sm:w-auto">
        <Link to="/modified-log" className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full border-[1.5px] border-line-strong bg-white text-ink-3 text-sm font-bold no-underline hover:bg-[#F3F6FC] hover:text-brand">
          <History size={18} aria-hidden="true" />{d.modified}
        </Link>
        <Link to="/claims" className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-[linear-gradient(135deg,#0A3ECC,#3949C8)] text-white text-sm font-bold no-underline shadow-[0_2px_4px_rgba(10,62,204,0.25),0_8px_18px_rgba(10,62,204,0.2)] hover:brightness-110">
          {d.viewAll}<ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  if (error) {
    return (
      <>{header}
        <p role="alert" className="text-red-700 text-sm">{error} <button type="button" onClick={() => setReload((n) => n + 1)} className="underline font-bold">{t.claims.retry}</button></p>
      </>
    );
  }
  if (!data) return <>{header}<p className="text-sm text-gray-600">{t.loading}</p></>;

  const now = Date.now();
  const average = averageText(data.average_resolution_hours);
  const maxCategory = Math.max(1, ...data.by_category.map((c) => c.count));
  const categoryTotal = data.by_category.reduce((sum, c) => sum + c.count, 0);

  return (
    <>
      {header}
      <KpiStrip items={[
        { key: 'new', to: '/claims?tab=new', label: t.status.new, value: data.counts.new, note: d.waitingNote(data.waiting_for_assignment), icon: Inbox, tone: 'brand' },
        { key: 'progress', to: '/claims?tab=in_progress', label: t.status.in_progress, value: data.counts.in_progress, note: d.staffNote(data.staff_in_progress), icon: Loader, tone: 'amber' },
        { key: 'resolved', to: '/claims?tab=resolved', label: t.status.resolved, value: data.counts.resolved, note: d.resolvedNote, icon: CheckCircle2, tone: 'green' },
        { key: 'closed', to: '/claims?tab=closed', label: t.status.closed, value: data.counts.closed, note: d.closedNote, icon: Archive, tone: 'slate' },
        { key: 'overdue', to: '/claims?tab=overdue', label: d.overdue, value: data.counts.overdue, note: d.overdueNote, icon: AlertTriangle, tone: 'red' },
        { key: 'average', to: '/claims?tab=resolved', label: d.average, value: average ? average.value : '—', unit: average ? d.units[average.unit] : '',
          note: d.averageNote(data.resolved_count), icon: Timer, tone: 'cyan' },
      ]} />

      <div className="flex flex-wrap gap-5 items-stretch">
        <div className="flex-[999_1_790px] min-w-0 flex flex-col gap-5">
          <OverdueClaims rows={data.overdue} now={now} />
          <WaitingClaims rows={data.waiting} now={now} onAssigned={() => setReload((n) => n + 1)} />
        </div>

        <div className="flex-[1_1_320px] min-w-0 flex flex-wrap gap-5">
          <ClaimsByStatus parts={STATUS.map((s) => ({ key: s.key, label: t.status[s.key], value: data.counts[s.key] || 0, color: s.color }))} />

          <section className={`flex-[1_1_300px] ${card}`}>
            <CardHeader icon={Tags} tone="bg-[#EEF0FD] text-[#3949C8]" title={d.byCategory} help={d.byCategoryHelp}
              right={categoryTotal > 0 ? <CountChip>{d.total(categoryTotal)}</CountChip> : null} />
            {data.by_category.length === 0 ? <Empty icon={Tags} tone="bg-[#F1F3F4] text-ink-2" text={d.noClaims} /> : (
              <ul className="px-4 sm:px-6 py-5 flex flex-col gap-4 list-none m-0">
                {data.by_category.map((c, i) => {
                  const color = PALETTE[i % PALETTE.length];
                  return (
                    <li key={c.name}>
                      <div className="flex items-center gap-2 text-sm">
                        <span aria-hidden="true" className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: color }} />
                        <span className="text-ink-3 min-w-0 break-words flex-1">{categoryName(c)}</span>
                        <span className="font-bold tabular-nums">{c.count}</span>
                        <span className="w-9 text-right text-[11.5px] text-ink-2 tabular-nums">{Math.round((c.count / categoryTotal) * 100)}%</span>
                      </div>
                      <div className="mt-1.5 h-2 rounded-full bg-[#F1F3F4]" aria-hidden="true">
                        <div className="h-2 rounded-full" style={{ width: `${Math.round((c.count / maxCategory) * 100)}%`, background: color }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <div className="flex flex-wrap gap-5 items-stretch">
        <TeamWorkload refresh={reload} />
        <RecentActivity refresh={reload} />
      </div>
    </>
  );
}
