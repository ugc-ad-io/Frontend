import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { ArrowUpRight, Bell, Check, Copy, Download, FileText, Plus, RefreshCw, Search, Target, TrendingUp, Upload, Users, Wallet, X } from 'lucide-react';
import AdminLayout from '../components/AdminLayout';
import SalesPerformanceBoard from '../components/SalesPerformanceBoard';
import SalesLeadProgress from '../components/SalesLeadProgress';
import SalesAuditHistory from '../components/SalesAuditHistory';
import SalesDemoLogin from '../components/SalesDemoLogin';
import { apiErrorMessage } from '../utils/apiError';
import { useAuth } from '../App';
import '../styles/admin-sales.css';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api/sales`;
const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const cash = (value) => INR.format(Number(value || 0));
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const monthKey = () => { const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).formatToParts(new Date()); return `${parts.find(p => p.type === 'year').value}-${parts.find(p => p.type === 'month').value}`; };
const requestId = () => window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const STAGES = { submitted: 'Submitted', contacted: 'Contacted', demo_done: 'Demo done', signed_up: 'Signed up', approved: 'Approved', first_recharge: 'First recharge', repeat_recharge: 'Repeat recharge', lost: 'Lost' };
const SOURCES = { past_client: 'Past client', cold_outreach: 'Cold outreach', referral: 'Referral', event: 'Event' };
const ASSETS = { pitch_deck: 'Pitch deck', pricing: 'Pricing', demo_video: 'Demo video', sample_campaign: 'Sample campaign', email_template: 'Email template', whatsapp_template: 'WhatsApp template' };
const NEW_LEAD = { brand_name: '', website: '', contact_person: '', designation: '', email: '', phone: '', industry: '', monthly_budget: '', source: 'cold_outreach', notes: '', next_follow_up: '', salesperson_id: '' };
const download = (body, filename, type = 'text/csv') => {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const localDateTime = (value) => value ? new Date(value).toISOString() : null;
const localInput = value => { if (!value) return ''; const stamp = new Date(value); return new Date(stamp.getTime() - stamp.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

function Field({ label, children, ...props }) {
  return <label className="sales-field"><span>{label}</span>{children || <input {...props} />}</label>;
}
function LeadDataFields({ input, linked = false }) {
  return <div className="sales-form-grid">
    {[
      ['brand_name', 'Brand name', 'text', 160], ['contact_person', 'Contact person', 'text', 160],
      ['designation', 'Designation', 'text', 160], ['email', 'Email', 'email', 254],
      ['phone', 'Phone / WhatsApp', 'tel', 40], ['website', 'Website', 'text', 500],
      ['industry', 'Industry', 'text', 100], ['monthly_budget', 'Estimated monthly UGC budget (₹)', 'number'],
    ].map(([key, label, type, maxLength]) => <Field key={key} label={label} type={type}
      required={key === 'brand_name'} maxLength={maxLength} min={type === 'number' ? 0 : undefined}
      max={type === 'number' ? 1e10 : undefined} step={type === 'number' ? '0.01' : undefined}
      disabled={linked && ['brand_name', 'contact_person'].includes(key)} {...input(key)} />)}
    <Field label="Lead source"><select {...input('source')}>{Object.entries(SOURCES).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></Field>
  </div>;
}
function Empty({ children }) { return <div className="sales-empty"><FileText size={28} /><p>{children}</p></div>; }
function Stage({ value }) { return <span className={`sales-stage sales-stage-${value}`}>{STAGES[value] || value}</span>; }
function Modal({ title, children, close }) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') {
        const nodes = ref.current?.querySelectorAll('button, input, select, textarea, a[href], [tabindex="0"]');
        const enabled = [...(nodes || [])].filter(el => !el.disabled);
        if (e.shiftKey && document.activeElement === enabled[0]) { e.preventDefault(); enabled.at(-1)?.focus(); }
        if (!e.shiftKey && document.activeElement === enabled.at(-1)) { e.preventDefault(); enabled[0]?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus(); };
  }, [close]);
  return <div className="sales-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <section ref={ref} tabIndex={-1} className="sales-modal" role="dialog" aria-modal="true" aria-label={title}>
      <header><h2>{title}</h2><button type="button" className="sales-icon" aria-label="Close" onClick={close}><X size={20} /></button></header>
      {children}
    </section>
  </div>;
}

export default function AdminSales() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');
  const copyTimer = useRef(null);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({ status: '', source: '', industry: '', salesperson_id: '', from: '', to: '' });
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState({});
  const [selected, setSelected] = useState(null);
  const [activity, setActivity] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [period, setPeriod] = useState('monthly');
  const [analyticsPerson, setAnalyticsPerson] = useState('');
  const [analyticsSource, setAnalyticsSource] = useState('');
  const [analyticsDates, setAnalyticsDates] = useState({ from: '', to: '' });
  const [analyticsOrder, setAnalyticsOrder] = useState('value_desc');
  const analyticsRequest = useRef(0);
  const [demo, setDemo] = useState(null);
  const [audits, setAudits] = useState(null);
  const [report, setReport] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; clearTimeout(copyTimer.current); }; }, []);

  const reload = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    try {
      const response = await axios.get(`${API}/workspace`);
      if (active.current) { setData(response.data); setSelected(previous => previous ? response.data.leads.find(lead => lead.id === previous.id) || previous : previous); setError(''); }
    } catch (e) {
      if (active.current) setError(apiErrorMessage(e, 'Could not load the sales workspace'));
    } finally { if (active.current) setLoading(false); }
  }, []);
  useEffect(() => { reload(true); const timer = setInterval(() => reload(), 60000); return () => clearInterval(timer); }, [reload]);
  const close = useCallback(() => { setDialog(null); setActivity(null); setWarnings([]); }, []);
  const changeTab = (value) => { setParams(value === 'overview' ? {} : { tab: value }); setQuery(''); };
  useEffect(() => { setQuery(''); }, [tab]);
  const fetchExtra = useCallback(async () => {
    try {
      if (tab === 'performance' && data?.can_manage) {
        const request = ++analyticsRequest.current;
        if (period === 'custom' && (!analyticsDates.from || !analyticsDates.to || analyticsDates.from > analyticsDates.to)) return;
        const response = await axios.get(`${API}/analytics`, { params: { period, ...(analyticsPerson ? { salesperson_id: analyticsPerson } : {}), ...(analyticsSource ? { source: analyticsSource } : {}), ...(period === 'custom' ? { from_date: analyticsDates.from, to_date: analyticsDates.to } : {}) } });
        if (active.current && request === analyticsRequest.current) setAnalytics(response.data);
      }
      if (tab === 'demo') setDemo((await axios.get(`${API}/demo`)).data);
      if (tab === 'audit' && data?.can_manage) setAudits((await axios.get(`${API}/audit`)).data);
    } catch (e) { toast.error(apiErrorMessage(e, 'Could not load this view')); }
  }, [tab, period, analyticsPerson, analyticsSource, analyticsDates, data?.can_manage]);
  useEffect(() => { fetchExtra(); }, [fetchExtra]);

  const run = async (fn, message = 'Saved', shouldClose = true) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); if (message) toast.success(message); if (shouldClose) close(); await reload(); await fetchExtra(); }
    catch (e) { toast.error(apiErrorMessage(e, 'Could not save. Please try again.')); }
    finally { setBusy(false); }
  };
  const copySalesCode = async code => {
    try {
      await navigator.clipboard.writeText(code);
      if (!active.current) return;
      clearTimeout(copyTimer.current);
      setCopiedCode(code);
      copyTimer.current = setTimeout(() => setCopiedCode(''), 2000);
    } catch (error) { toast.error('Could not copy the code. Please try again.'); }
  };
  const open = (type, values = {}) => { setForm({ ...values, request_id: requestId() }); setDialog(type); };
  const input = (key) => ({ value: form[key] ?? '', onChange: e => setForm(f => ({ ...f, [key]: key === 'phone' ? e.target.value.replace(/^\s*0+/, '') : e.target.value })) });
  const showLead = async (lead) => {
    setSelected(lead); setActivity(null); setDialog('detail');
    try { const res = await axios.get(`${API}/leads/${encodeURIComponent(lead.id)}`); setSelected(res.data.lead); setActivity(res.data.activities); }
    catch (e) { toast.error(apiErrorMessage(e, 'Could not load this lead')); close(); }
  };
  const visible = useMemo(() => (data?.leads || []).filter(lead => {
    if (tab === 'brands' && !lead.brand_id) return false;
    if (tab === 'followups' && !lead.follow_up_due && !lead.needs_reassignment) return false;
    if (query && ![lead.brand_name, lead.email, lead.phone, lead.contact_person, lead.industry, lead.salesperson_name].some(x => String(x || '').toLowerCase().includes(query.toLowerCase()))) return false;
    return (!filters.status || lead.status === filters.status) && (!filters.source || lead.source === filters.source) && (!filters.industry || lead.industry === filters.industry) && (!filters.salesperson_id || lead.salesperson_id === filters.salesperson_id) && (!filters.from || lead.created_at.slice(0, 10) >= filters.from) && (!filters.to || lead.created_at.slice(0, 10) <= filters.to);
  }), [data, query, filters, tab]);

  if (loading) return <AdminLayout><div className="sales-loading" role="status">Loading your sales workspace…</div></AdminLayout>;
  if (!data) return <AdminLayout><div className="sales-page"><p role="alert">{error}</p><button onClick={() => reload(true)}>Retry</button></div></AdminLayout>;
  const members = data.members || [];
  const salespeople = new Map(members.map(member => [member.id, member.name || member.id]));
  data.leads.forEach(lead => {
    if (lead.salesperson_id && !salespeople.has(lead.salesperson_id)) salespeople.set(lead.salesperson_id, lead.salesperson_name || lead.salesperson_id);
  });
  const canManage = data.can_manage;
  const superAdmin = data.is_super_admin;
  const discountBrands = data.leads;
  const canRequestDiscount = user?.admin_role === 'sales' || user?.admin_role === 'sales_manager';
  const updateAnalyticsFilter = (setter, value) => { analyticsRequest.current += 1; setAnalytics(null); setter(value); };
  const analyticsRanking = [...(analytics?.leaderboard || [])].sort((a, b) => {
    if (analyticsOrder === 'name_asc') return a.name.localeCompare(b.name);
    if (analyticsOrder === 'name_desc') return b.name.localeCompare(a.name);
    if (analyticsOrder === 'count_desc') return b.recharge_count - a.recharge_count || b.recharge_value - a.recharge_value;
    return analyticsOrder === 'value_asc' ? a.recharge_value - b.recharge_value : b.recharge_value - a.recharge_value;
  });
  const canRaiseDispute = user?.admin_role !== 'sales_manager';
  const canAddLeads = tab === 'overview' || tab === 'leads';
  const month = monthKey();
  const monthEntries = data.ledger.filter(e => new Date(e.created_at).toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).startsWith(month));
  const rechargeValue = monthEntries.reduce((sum, e) => sum + Number(e.recharge_amount || 0), 0);
  const targetAmount = data.targets.filter(t => t.month === month).reduce((sum, t) => sum + Number(t.amount), 0);
  const tasks = data.leads.filter(l => l.follow_up_due || l.needs_reassignment);
  const leadList = <>
    <div className="sales-filters sales-lead-filters">
      <label className="sales-search"><Search size={17} /><input aria-label="Search leads" placeholder="Search brand, contact or industry" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <select aria-label="Filter by status" value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}><option value="">All stages</option>{Object.entries(STAGES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <select aria-label="Filter by source" value={filters.source} onChange={e => setFilters(f => ({ ...f, source: e.target.value }))}><option value="">All sources</option>{Object.entries(SOURCES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <select aria-label="Filter by industry" value={filters.industry} onChange={e => setFilters(f => ({ ...f, industry: e.target.value }))}><option value="">All industries</option>{[...new Set(data.leads.map(l => l.industry).filter(Boolean))].sort().map(i => <option key={i}>{i}</option>)}</select>
      {canManage && <select aria-label="Filter by salesperson" value={filters.salesperson_id} onChange={e => setFilters(f => ({ ...f, salesperson_id: e.target.value }))}><option value="">All salespeople</option>{[...salespeople].sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>}
      <Field label="From" type="date" value={filters.from} onChange={e => setFilters(f => ({ ...f, from: e.target.value }))} />
      <Field label="To" type="date" value={filters.to} onChange={e => setFilters(f => ({ ...f, to: e.target.value }))} />
      {(query || Object.values(filters).some(Boolean)) && <button className="sales-link" onClick={() => { setFilters({ status: '', source: '', industry: '', salesperson_id: '', from: '', to: '' }); setQuery(''); }}>Clear</button>}
    </div>
    {visible.length ? <div className="sales-table-wrap"><table className="sales-table"><thead><tr><th>Brand / contact</th><th>Stage</th>{canManage && <th>Salesperson</th>}<th>Last follow-up</th><th>Next follow-up</th><th>Recharge value</th><th /></tr></thead><tbody>
      {visible.map(lead => <tr key={lead.id}>
        <td><button className="sales-brand-link" onClick={() => showLead(lead)}>{lead.brand_name}</button><small>{lead.contact_person || lead.industry || SOURCES[lead.source]}</small></td>
        <td><Stage value={lead.status} />{lead.needs_reassignment && <small className="sales-warning">{canManage ? 'Review assignment' : 'Follow-up overdue'}</small>}</td>
        {canManage && <td>{lead.salesperson_name}</td>}<td>{date(lead.last_activity_at || lead.created_at)}</td><td className={lead.follow_up_due ? 'sales-warning' : ''}>{date(lead.next_follow_up)}</td><td>{cash(lead.recharge_value)}</td>
        <td><button className="sales-icon" aria-label={`Open ${lead.brand_name}`} onClick={() => showLead(lead)}><ArrowUpRight size={18} /></button></td>
      </tr>)}
    </tbody></table></div> : <Empty>{tab === 'followups' ? 'You’re up to date. No follow-ups are due.' : 'No matching brands or leads. Add a lead to get started.'}</Empty>}
  </>;

  return <AdminLayout><div className="sales-page" data-testid="sales-workspace">
    <div className="sales-heading"><div><span className="sales-eyebrow">SALES WORKSPACE</span><h1>{superAdmin ? 'Sales overview' : canManage ? 'Your team, in focus' : 'Build lasting brand relationships'}</h1><p>{superAdmin ? 'Manage referrals, team ownership and recharge commissions.' : canManage ? 'Keep your team moving, from first contact to repeat recharge.' : 'Your leads, your brands and every recharge you help bring in.'}</p></div>
      <div className="sales-heading-tools">{tab === 'overview' && data.referral_code && <section className="sales-referral" aria-label="Referral code"><div className="sales-referral-info"><span className="sales-referral-label">Referral code</span><code>{data.referral_code}</code></div><button className="sales-button" aria-live="polite" onClick={() => copySalesCode(data.referral_code)}>{copiedCode === data.referral_code ? <Check size={16} /> : <Copy size={16} />}{copiedCode === data.referral_code ? 'Copied' : 'Copy code'}</button></section>}<div className="sales-actions"><button className="sales-button" aria-label="Refresh sales workspace" disabled={busy} onClick={() => reload()}><RefreshCw size={16} /></button><button className="sales-button" disabled={busy} onClick={() => run(async () => download((await axios.get(`${API}/export`)).data, 'sales-leads-masked.csv'), 'Masked export downloaded', false)}><Download size={16} />Masked export</button>{canManage && canAddLeads && <button className="sales-button" onClick={() => { setReport(null); open('import'); }}><Upload size={16} />Import CSV</button>}{canAddLeads && <button className="sales-button primary" onClick={() => open('lead', { ...NEW_LEAD, salesperson_id: superAdmin ? '' : user?.id })}><Plus size={17} />Add lead</button>}</div></div>
    </div>
    {error && <div role="alert" className="sales-error">{error} <button onClick={() => reload()}>Retry</button></div>}

    {tab === 'overview' && <>
      <SalesDemoLogin canEdit={superAdmin} />
      <div className="sales-metrics">
        {[ [Users, 'Assigned brands', data.leads.filter(l => l.brand_id).length, `${data.leads.length} leads in your workspace`], [TrendingUp, 'Recharge value this month', cash(rechargeValue), 'Successful wallet recharges'], [Wallet, 'Approved, unpaid earnings', cash(data.earnings.approved), `${cash(data.earnings.paid)} paid externally`], [Target, 'Monthly recharge target', cash(targetAmount), targetAmount ? `${Math.round(rechargeValue / targetAmount * 100)}% achieved` : 'No target set for this month'] ].map(([Icon, title, value, sub]) => <section className="sales-metric" key={title}><span><Icon size={19} />{title}</span><strong>{value}</strong><small>{sub}</small>{title === 'Monthly recharge target' && targetAmount > 0 && <progress value={Math.min(rechargeValue, targetAmount)} max={targetAmount} />}</section>)}
      </div>
      <div className="sales-overview-grid"><section className="sales-panel"><div className="sales-panel-head"><h2>Next actions</h2><button className="sales-link" onClick={() => changeTab('followups')}>View all</button></div>{tasks.length ? tasks.slice(0, 5).map(l => <button className="sales-task" key={l.id} onClick={() => showLead(l)}><span><strong>{l.brand_name}</strong><small>{l.needs_reassignment ? '60-day follow-up window needs attention' : 'Follow-up due'} · {l.salesperson_name}</small></span><ArrowUpRight size={17} /></button>) : <Empty>No overdue follow-ups. Keep the conversations going.</Empty>}</section>
        <section className="sales-panel"><div className="sales-panel-head"><h2><Bell size={18} /> Updates</h2></div>{data.alerts.length ? data.alerts.slice(0, 5).map(a => <article className="sales-update" key={a.id}><strong>{a.title}</strong><p>{a.message}</p><small>{date(a.created_at)}</small></article>) : <Empty>Brand activity and follow-up alerts will appear here.</Empty>}</section></div>
    </>}

    {tab === 'leads' && <section className="sales-panel"><div className="sales-panel-head"><h2>Sales pipeline</h2></div><SalesPerformanceBoard leads={canManage ? data.leads : data.leads.filter(lead => lead.salesperson_id === user?.id)} members={canManage ? members : []} stages={STAGES} onOpen={showLead} canManage={canManage} /></section>}
    {['leads', 'brands', 'followups'].includes(tab) && <section className="sales-panel"><div className="sales-panel-head"><h2>{tab === 'brands' ? 'Your brands' : tab === 'followups' ? 'Follow-ups & inactive accounts' : 'Lead pipeline'}</h2><span>{visible.length} records</span></div>{leadList}</section>}

    {tab === 'earnings' && <>
      <div className="sales-metrics">{['pending', 'approved', 'paid'].map(s => <section className="sales-metric" key={s}><span>{s === 'approved' ? 'Approved & unpaid' : s === 'paid' ? 'Paid externally' : 'Pending'}</span><strong>{cash(data.earnings[s])}</strong><small>{s === 'pending' ? 'Successful recharges are automatically approved' : s === 'paid' ? 'Recorded bank / UPI payments' : 'Commission ready for external payment'}</small></section>)}</div>
      <section className="sales-panel"><div className="sales-panel-head"><h2>Commission ledger</h2><span>Rate recorded at recharge time</span></div><p className="sales-note">Payments are made outside UGCAD. A rate change applies only to future recharges; earlier earnings keep their recorded rate.</p>
        {data.ledger.length ? <div className="sales-table-wrap"><table className="sales-table"><thead><tr><th>Date / brand</th>{canManage && <th>Salesperson</th>}<th>Recharge</th><th>Rate</th><th>Earnings</th><th>Status</th><th>Payment</th></tr></thead><tbody>{data.ledger.map(e => <tr key={e.id}><td><strong>{e.brand_name}</strong><small>{date(e.created_at)} · {e.transaction_id}</small></td>{canManage && <td>{members.find(m => m.id === e.salesperson_id)?.name || e.salesperson_id}</td>}<td>{cash(e.recharge_amount)}</td><td>{e.commission_percent}%</td><td>{cash(e.commission_amount)}</td><td><Stage value={e.status} /></td><td>{e.payment ? <span>{e.payment.reference}<small>{date(e.payment.paid_date)}</small></span> : canManage && e.commission_amount !== 0 ? <button className="sales-button" disabled={busy} onClick={() => open('paid', { entry_id: e.id, offset: e.commission_amount < 0, reference: '', paid_date: new Date().toLocaleDateString('en-CA') })}>{e.commission_amount < 0 ? 'Record offset' : 'Mark paid'}</button> : '—'}{superAdmin && e.kind !== 'correction' && <button className="sales-link" onClick={() => open('correction', { entry_id: e.id, corrected_amount: e.commission_amount, reason: '' })}>Correct entry</button>}</td></tr>)}</tbody></table></div> : <Empty>Successful referred-brand recharges will appear here automatically.</Empty>}
      </section>
      <section className="sales-panel"><h2>Monthly targets</h2>{data.targets.length ? data.targets.map(t => { const value = data.ledger.filter(e => e.salesperson_id === t.salesperson_id && new Date(e.created_at).toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).startsWith(t.month)).reduce((n, e) => n + e.recharge_amount, 0); return <div className="sales-target" key={`${t.salesperson_id}:${t.month}`}><strong>{members.find(m => m.id === t.salesperson_id)?.name || 'Your target'} · {t.month}</strong><span>{cash(value)} / {cash(t.amount)}</span><progress max={t.amount || 1} value={Math.min(value, t.amount || 1)} /></div>; }) : <Empty>Your monthly recharge targets will appear here.</Empty>}</section>
    </>}

    {tab === 'assets' && <section className="sales-panel"><div className="sales-panel-head"><h2>Everything for your next pitch</h2><button className="sales-button primary" onClick={() => open('asset', { title: '', kind: 'pitch_deck', url: '', content: '' })}><Plus size={16} />Add asset</button></div><div className="sales-asset-grid">{data.assets.map(a => <article className="sales-asset" key={a.id}><span className="sales-eyebrow">{ASSETS[a.kind]}</span><h3>{a.title}</h3>{a.content && <p className="sales-template">{a.content}</p>}<div className="sales-actions">{a.url && <a className="sales-button" href={a.url.startsWith('/') ? `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}${a.url}` : a.url} target="_blank" rel="noreferrer">Open asset <ArrowUpRight size={15} /></a>}{a.content && <button className="sales-button" onClick={() => run(() => navigator.clipboard.writeText(a.content), 'Template copied', false)}>Copy template</button>}{canManage && <button className="sales-link" disabled={busy} onClick={() => run(() => axios.delete(`${API}/assets/${a.id}`), 'Asset archived', false)}>Archive</button>}</div></article>)}</div>{!data.assets.length && <Empty>Pitch decks, pricing, demo videos and outreach templates will appear here.</Empty>}</section>}

    {tab === 'demo' && <section className="sales-panel"><div className="sales-panel-head"><div><span className="sales-eyebrow">SHARED SANDBOX</span><h2>{demo?.brand_name || 'Demo brand'}</h2></div><span className="sales-stage">Sample data</span></div><p className="sales-note">One shared demo brand for the whole sales team. Use this to demonstrate campaigns and wallet recharges; all actions stay inside the sandbox.</p>{demo ? <><div className="sales-metrics"><section className="sales-metric"><span>Demo wallet</span><strong>{cash(demo.wallet_balance)}</strong><small>{demo.recharges} simulated recharges</small></section><section className="sales-metric"><span>Sample campaigns</span><strong>{demo.campaigns.length}</strong><small>Approval: {demo.approval_status}</small></section></div><div className="sales-actions">{[['recharge', 'Simulate ₹5,000 recharge'], ['campaign', 'Create sample campaign'], ['reset', 'Reset shared demo']].map(([action, label]) => <button key={action} className="sales-button" disabled={busy} onClick={() => run(async () => setDemo((await axios.post(`${API}/demo/${action}`)).data), 'Demo updated', false)}>{label}</button>)}</div>{demo.campaigns.map(c => <div className="sales-task" key={c.id}><strong>{c.title}</strong><span>{c.status} · {c.bids} bids</span></div>)}</> : <p role="status">Loading shared demo…</p>}</section>}

    {tab === 'performance' && canManage && <><section className="sales-panel"><div className="sales-panel-head sales-team-performance-head"><h2>Team performance</h2><div className="sales-performance-controls" aria-label="Team performance filters"><Field label="Salesperson"><select aria-label="Filter team performance by salesperson" value={analyticsPerson} onChange={e => { analyticsRequest.current += 1; setAnalytics(null); setAnalyticsPerson(e.target.value); }}><option value="">All salespeople</option>{[...members].sort((a, b) => (a.name || '').localeCompare(b.name || '')).map(member => <option key={member.id} value={member.id}>{member.name}</option>)}</select></Field><Field label="Period"><select aria-label="Leaderboard period" value={period} onChange={e => { analyticsRequest.current += 1; setAnalytics(null); setPeriod(e.target.value); }}><option value="weekly">This week</option><option value="monthly">This month</option><option value="quarterly">This quarter</option><option value="all_time">All time</option><option value="custom">Custom dates</option></select></Field><Field label="Lead source"><select aria-label="Filter team performance by source" value={analyticsSource} onChange={e => updateAnalyticsFilter(setAnalyticsSource, e.target.value)}><option value="">All sources</option>{Object.entries(SOURCES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field>{period === 'custom' && <><Field label="From date" aria-label="Team performance from date" type="date" value={analyticsDates.from} max={analyticsDates.to || undefined} onChange={e => updateAnalyticsFilter(setAnalyticsDates, { ...analyticsDates, from: e.target.value })} /><Field label="To date" aria-label="Team performance to date" type="date" value={analyticsDates.to} min={analyticsDates.from || undefined} onChange={e => updateAnalyticsFilter(setAnalyticsDates, { ...analyticsDates, to: e.target.value })} /></>}<Field label="Sort leaderboard"><select aria-label="Sort team leaderboard" value={analyticsOrder} onChange={e => setAnalyticsOrder(e.target.value)}><option value="value_desc">Recharge value: high to low</option><option value="value_asc">Recharge value: low to high</option><option value="count_desc">Most recharges</option><option value="name_asc">Name: A to Z</option><option value="name_desc">Name: Z to A</option></select></Field><button className="sales-button" type="button" onClick={() => { analyticsRequest.current += 1; setAnalytics(null); setPeriod('monthly'); setAnalyticsPerson(''); setAnalyticsSource(''); setAnalyticsDates({ from: '', to: '' }); setAnalyticsOrder('value_desc'); }}>Clear filters</button></div></div><p className="sales-note">Filters apply to all metrics. Dates use recharge dates for earnings and lead creation dates for the funnel. Sorting changes the leaderboard only.</p>{analytics ? <><h3>Recharge leaderboard</h3><p className="sales-note">Wallet recharge value in ₹.</p>{analyticsRanking.length ? analyticsRanking.map((r, i) => <div className="sales-rank" key={r.salesperson_id}><span className="sales-rank-num">{i + 1}</span><strong>{r.name}</strong><span>{r.recharge_count} recharges</span><b>{cash(r.recharge_value)}</b></div>) : <Empty>No recharges recorded this period.</Empty>}<h3>Lead conversion funnel</h3><div className="sales-funnel">{Object.entries(analytics.funnel).map(([key, count]) => <div key={key}><span>{STAGES[key]}</span><strong>{count}</strong><progress max={analytics.funnel.submitted || 1} value={count} /></div>)}</div>{superAdmin && <div className="sales-metrics"><section className="sales-metric"><span>Sales commission cost</span><strong>{cash(analytics.sales_commission_cost)}</strong></section><section className="sales-metric"><span>Commission cost per recharging brand</span><strong>{cash(analytics.commission_cost_per_recharging_brand)}</strong><small>Based on sales commissions only</small></section></div>}</> : <p role="status">{period === 'custom' && (!analyticsDates.from || !analyticsDates.to) ? 'Choose From and To dates to see performance.' : period === 'custom' && analyticsDates.from > analyticsDates.to ? 'From date must be on or before To date.' : 'Loading performance...'}</p>}</section></>}

    {tab === 'team' && canManage && <section className="sales-panel"><div className="sales-panel-head"><h2>Team & monthly targets</h2><button className="sales-button primary" onClick={() => open('target', { salesperson_id: members[0]?.id || '', month, amount: '' })}><Target size={16} />Set target</button></div>{superAdmin && <p className="sales-note">Create Sales Executive and Sales Manager logins in <a href="/dashboard/admin/roles">Team & Roles</a>, then assign executives to their manager here.</p>}{members.length ? members.map(m => <div className="sales-task" key={m.id}><div><strong>{m.name}</strong><small>{m.admin_role === 'sales_manager' ? 'Sales Manager' : 'Sales Executive'}{m.banned ? ' · Inactive' : ''} · {m.email}</small>{m.sales_manager_id && <small>Manager: {members.find(x => x.id === m.sales_manager_id)?.name || 'Assigned'}</small>}</div><div className="sales-actions"><button className="sales-button" onClick={() => open('target', { salesperson_id: m.id, month, amount: data.targets.find(t => t.salesperson_id === m.id && t.month === month)?.amount || '' })}>Set target</button>{superAdmin && m.admin_role === 'sales' && <button className="sales-button" onClick={() => open('team', { employee_id: m.id, salesperson_id: m.sales_manager_id || '', reason: '' })}>Assign manager</button>}</div></div>) : <Empty>Add your sales team in Team & Roles.</Empty>}</section>}

    {tab === 'approvals' && <section className="sales-panel sales-discounts">
      <div className="sales-panel-head"><h2>Platform commission discounts</h2>{canRequestDiscount && <button className="sales-button primary" onClick={() => open('discount', { lead_id: discountBrands[0]?.id || '', percent: '', reason: '' })}><Plus size={16} />Add discount request</button>}</div>
      <p className="sales-note">All discounts require Super Admin approval. A 10% discount on a 20% platform fee makes the effective fee 18%. Recharge commissions are unchanged.</p>
      {data.discounts.length ? <div className="sales-discount-list">{data.discounts.map(d => <article className="sales-discount-card" key={d.id}>
        <header className="sales-discount-head">
          <div><h3>{data.leads.find(l => l.id === d.lead_id)?.brand_name || d.brand_name || 'Brand discount'}</h3><p>Requested {date(d.created_at)}</p></div>
          <div className="sales-discount-badges"><strong>{d.percent}% discount</strong><Stage value={d.status} /></div>
        </header>
        <dl className="sales-discount-details">
          <div><dt>Request reason</dt><dd>{d.reason || 'No reason provided.'}</dd></div>
          {d.decision_notes && <div><dt>Review notes</dt><dd>{d.decision_notes}</dd></div>}
        </dl>
        {d.status === 'approved' && d.discount_code && <div className="sales-discount-code">
          <div className="sales-discount-code-row"><div><span>Approved discount code</span><code>{d.discount_code}</code></div><button className="sales-button" disabled={busy} aria-live="polite" onClick={() => copySalesCode(d.discount_code)}>{copiedCode === d.discount_code ? <Check size={16} /> : <Copy size={16} />}{copiedCode === d.discount_code ? 'Copied' : 'Copy code'}</button></div>
          <p>{d.redeemed_at ? 'Activated by the brand.' : 'Share with the brand to use during signup or in Wallet.'}</p>
        </div>}
        {superAdmin && d.status === 'pending' && <div className="sales-actions"><button className="sales-button primary" disabled={busy} onClick={() => open('discountDecision', { id: d.id, decision: 'approved', notes: '' })}>Approve</button><button className="sales-button" disabled={busy} onClick={() => open('discountDecision', { id: d.id, decision: 'rejected', notes: '' })}>Reject</button></div>}
      </article>)}</div> : <Empty>No discount requests yet.</Empty>}
    </section>}

    {tab === 'disputes' && <section className="sales-panel"><div className="sales-panel-head"><h2>Brand ownership disputes</h2>{canRaiseDispute && <button className="sales-button" onClick={() => open('dispute', { lead_id: data.leads[0]?.id || '', reason: '' })}>Raise dispute</button>}</div>{data.disputes.length ? data.disputes.map(d => <article className="sales-update" key={d.id}><div className="sales-panel-head"><strong>{data.leads.find(l => l.id === d.lead_id)?.brand_name || 'Brand ownership'}</strong><Stage value={d.status} /></div><p>{d.reason}</p>{d.resolution_notes && <p>Resolution: {d.resolution_notes}</p>}<small>{date(d.created_at)}</small>{canManage && d.status === 'open' && <button className="sales-button" onClick={() => open('resolve', { id: d.id, notes: '', salesperson_id: '' })}>Resolve dispute</button>}</article>) : <Empty>No ownership disputes.</Empty>}</section>}

    {tab === 'audit' && canManage && <SalesAuditHistory entries={audits} members={members} leads={data.leads} />}

    {tab === 'settings' && superAdmin && <section className="sales-panel sales-settings"><h2>Sales settings</h2><p className="sales-note">One commission rate for the whole team. Changes apply to future recharges from all referred brands. Existing commission entries retain their original amount.</p><dl className="sales-facts"><div><dt>Recharge commission</dt><dd>{data.settings.commission_percent}%</dd></div><div><dt>No-follow-up alert</dt><dd>{data.settings.inactivity_days} days</dd></div><div><dt>No-recharge alert</dt><dd>{data.settings.dormant_days} days</dd></div><div><dt>Recharge email reminders</dt><dd>{data.settings.first_recharge_email_enabled ? `After ${data.settings.first_recharge_email_days || 7} days without a recharge` : 'Off'}</dd></div><div><dt>Low-wallet alert</dt><dd>{cash(data.settings.low_wallet_amount)}</dd></div></dl><button className="sales-button primary" onClick={() => open('settings', data.settings)}>Edit settings</button></section>}

    {dialog && <Modal title={dialog === 'detail' ? selected?.brand_name || 'Lead details' : ({ lead: 'Add a new lead', import: 'Import leads from CSV', paid: 'Record an external payment', target: 'Set monthly recharge target', team: 'Assign Sales Manager', asset: 'Add a sales asset', settings: 'Sales settings', activity: 'Log follow-up activity', assign: 'Reassign ownership', discount: 'Request platform fee discount', discountDecision: 'Review discount request', dispute: 'Raise ownership dispute', resolve: 'Resolve ownership dispute', edit: 'Update lead', editData: 'Edit lead data', deleteLead: 'Delete lead', correction: 'Correct a commission entry' })[dialog] || 'Sales'} close={close}>
      {dialog === 'detail' && selected && <div className="sales-modal-body"><div className="sales-panel-head"><Stage value={selected.status} /><span>{selected.salesperson_name}</span></div><dl className="sales-facts">{[['Contact', selected.contact_person], ['Designation', selected.designation], ['Email', selected.email], ['Phone / WhatsApp', selected.phone], ['Website', selected.website], ['Industry', selected.industry], ['Budget per month', cash(selected.monthly_budget)], ['Source', SOURCES[selected.source]], ['Last follow-up', date(selected.last_activity_at)], ['Next follow-up', date(selected.next_follow_up)], ...(selected.brand_id ? [['Wallet balance', cash(selected.wallet_balance)], ['Campaigns running', selected.active_campaigns], ['Bids received', selected.bids_received], ['Successful recharges', selected.recharge_count], ['Last website activity', date(selected.last_seen_at)], ['Platform fee discount', `${selected.discount_percent || 0}%`]] : [])].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}</dl>{selected.notes && <p className="sales-template">{selected.notes}</p>}{selected.lost_reason && <p>Lost reason: {selected.lost_reason}</p>}
        <div className="sales-actions"><button className="sales-button" onClick={() => open('editData', { ...Object.fromEntries(Object.keys(NEW_LEAD).filter(key => !['salesperson_id', 'next_follow_up', 'notes'].includes(key)).map(key => [key, selected[key] ?? NEW_LEAD[key]])), lead_id: selected.id })}>Edit lead data</button><button className="sales-button primary" onClick={() => open('activity', { lead_id: selected.id, kind: 'note', message: '', next_follow_up: '' })}>Log activity</button><button className="sales-button" onClick={() => open('edit', { lead_id: selected.id, status: selected.brand_id ? undefined : selected.status, lost_reason: selected.lost_reason || '', notes: selected.notes || '', next_follow_up: localInput(selected.next_follow_up) })}>Update lead</button>{canManage && <button className="sales-button" onClick={() => open('assign', { lead_id: selected.id, salesperson_id: selected.salesperson_id, reason: '' })}>Reassign</button>}{selected.brand_id && <><button className="sales-button" disabled={busy || selected.approval_status === 'approved'} onClick={() => run(() => axios.post(`${API}/leads/${encodeURIComponent(selected.id)}/priority-review`), 'Priority review requested', false)}>Request priority review</button><button className="sales-button" onClick={() => open('discount', { lead_id: selected.id, percent: '', reason: '' })}>Request discount</button></>}<button className="sales-button danger" disabled={busy} onClick={() => open('deleteLead', { lead_id: selected.id })}>Delete lead</button></div><SalesLeadProgress lead={selected} /><h3>Activity history</h3>{activity === null ? <p role="status">Loading activity…</p> : activity.length ? activity.map(a => <article className="sales-update" key={a.id}><strong>{a.author_name} · {a.kind}</strong><p className="sales-template">{a.message}</p><small>{new Date(a.created_at).toLocaleString('en-IN')}</small></article>) : <p className="sales-note">No activity logged yet. Log a follow-up to keep the assignment active.</p>}</div>}

      {dialog !== 'detail' && <form className="sales-modal-body" onSubmit={e => {
        e.preventDefault();
        if (dialog === 'deleteLead') return run(async () => {
          await axios.delete(`${API}/leads/${encodeURIComponent(form.lead_id)}`);
          setSelected(null);
          setData(d => ({ ...d, leads: d.leads.filter(lead => lead.id !== form.lead_id) }));
        }, 'Lead deleted');
        if (dialog === 'lead') return run(async () => { const res = await axios.post(`${API}/leads`, { ...form, monthly_budget: Number(form.monthly_budget || 0), salesperson_id: form.salesperson_id || null, next_follow_up: localDateTime(form.next_follow_up) }); if (res.data.warnings.length) { setWarnings(res.data.warnings); toast.message('Lead saved. Matching lead or brand details already exist.'); } }, 'Lead added');
        if (dialog === 'import') return run(async () => { const res = await axios.post(`${API}/import`, { csv_text: form.csv_text, request_id: form.request_id }); setReport(res.data); }, 'CSV processed', false);
        if (dialog === 'correction') return run(() => axios.post(`${API}/commissions/${encodeURIComponent(form.entry_id)}/correction`, { corrected_amount: Number(form.corrected_amount), reason: form.reason }), 'Correction recorded');
        if (dialog === 'paid') return run(() => axios.post(`${API}/commissions/${encodeURIComponent(form.entry_id)}/paid`, { reference: form.reference, paid_date: localDateTime(form.paid_date) }), 'External payment recorded');
        if (dialog === 'target') return run(() => axios.put(`${API}/targets`, { salesperson_id: form.salesperson_id, month: form.month, amount: Number(form.amount) }), 'Monthly target saved');
        if (dialog === 'team') return run(() => axios.put(`${API}/team/${encodeURIComponent(form.employee_id)}`, { salesperson_id: form.salesperson_id, reason: form.reason }), 'Manager assigned');
        if (dialog === 'asset') return run(() => axios.post(`${API}/assets`, { title: form.title, kind: form.kind, url: form.url, content: form.content }), 'Sales asset added');
        if (dialog === 'settings') return run(() => axios.put(`${API}/settings`, { commission_percent: Number(form.commission_percent), inactivity_days: Number(form.inactivity_days), dormant_days: Number(form.dormant_days), low_wallet_amount: Number(form.low_wallet_amount), first_recharge_email_enabled: Boolean(form.first_recharge_email_enabled), first_recharge_email_days: Number(form.first_recharge_email_days ?? 7) }), 'Sales settings updated');
        if (dialog === 'activity') return run(() => axios.post(`${API}/leads/${encodeURIComponent(form.lead_id)}/activities`, { kind: form.kind, message: form.message, next_follow_up: localDateTime(form.next_follow_up), request_id: form.request_id }), 'Activity logged');
        if (dialog === 'assign') return run(() => axios.post(`${API}/leads/${encodeURIComponent(form.lead_id)}/assign`, { salesperson_id: form.salesperson_id, reason: form.reason }), 'Ownership reassigned');
        if (dialog === 'discount') return run(async () => {
          let leadId = form.lead_id;
          if (leadId === 'new') {
            const res = await axios.post(`${API}/leads`, { brand_name: form.brand_name, email: form.email, source: 'cold_outreach', request_id: form.request_id });
            leadId = res.data.lead.id;
            setData(d => ({ ...d, leads: [...d.leads.filter(l => l.id !== leadId), res.data.lead] }));
            setForm(f => ({ ...f, lead_id: leadId }));
          }
          await axios.post(`${API}/leads/${encodeURIComponent(leadId)}/discounts`, { percent: Number(form.percent), reason: form.reason });
        }, 'Sent to Super Admin for approval');
        if (dialog === 'discountDecision') return run(() => axios.post(`${API}/discounts/${form.id}/decision`, { decision: form.decision, notes: form.notes }), `Discount ${form.decision}`);
        if (dialog === 'dispute') return run(() => axios.post(`${API}/disputes`, { lead_id: form.lead_id, reason: form.reason }), 'Ownership dispute raised');
        if (dialog === 'resolve') return run(() => axios.post(`${API}/disputes/${form.id}/resolve`, { notes: form.notes, salesperson_id: form.salesperson_id || null }), 'Dispute resolved');
        if (dialog === 'editData') return run(() => axios.patch(`${API}/leads/${encodeURIComponent(form.lead_id)}`, {
          ...(!selected.brand_id ? { brand_name: form.brand_name.trim(), contact_person: form.contact_person } : {}),
          designation: form.designation, email: form.email.trim(), phone: form.phone, website: form.website,
          industry: form.industry, monthly_budget: Number(form.monthly_budget || 0), source: form.source,
        }), 'Lead data updated');
        if (dialog === 'edit') return run(() => axios.patch(`${API}/leads/${encodeURIComponent(form.lead_id)}`, { ...(form.status ? { status: form.status } : {}), lost_reason: form.lost_reason, notes: form.notes, next_follow_up: localDateTime(form.next_follow_up) }), 'Lead updated');
      }}>
        {dialog === 'lead' && <>
          <div className="sales-form-grid">{[['brand_name', 'Brand name', 'text', true], ['website', 'Website', 'text'], ['contact_person', 'Contact person', 'text'], ['designation', 'Designation', 'text'], ['email', 'Email', 'email'], ['phone', 'Phone / WhatsApp', 'tel'], ['industry', 'Industry', 'text'], ['monthly_budget', 'Estimated monthly UGC budget (₹)', 'number']].map(([key, label, type, required]) => <Field key={key} label={label} type={type} required={required} min={type === 'number' ? '0' : undefined} maxLength={key === 'website' ? 500 : key === 'phone' ? 40 : 160} {...input(key)} />)}<Field label="Lead source"><select {...input('source')}>{Object.entries(SOURCES).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></Field><Field label="Next follow-up" type="datetime-local" {...input('next_follow_up')} />{canManage && <Field label="Salesperson"><select required {...input('salesperson_id')}><option value="">Choose salesperson</option>{members.filter(m => !m.banned).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>}</div><Field label="Notes"><textarea maxLength={5000} rows={3} {...input('notes')} /></Field><p className="sales-note">Matching contact details show a warning and do not block submission.</p>
        </>}
        {dialog === 'import' && <><p className="sales-note">Up to 1,000 leads per CSV. Leads are distributed evenly across active executives{superAdmin ? '' : ' in your team'}. Duplicate matches are allowed and reported.</p><button className="sales-link" type="button" onClick={() => download('brand_name,website,contact_person,designation,email,phone,industry,monthly_budget,source,notes,next_follow_up\n', 'sales-import-template.csv')}>Download blank CSV template</button><Field label="CSV file"><input type="file" accept=".csv,text/csv" required={!form.csv_text} onChange={async e => { const file = e.target.files[0]; if (!file) return; if (file.size > 2_000_000) return toast.error('Use a CSV smaller than 2 MB'); setForm(f => ({ ...f, csv_text: '', request_id: requestId() })); const text = await file.text(); setForm(f => ({ ...f, csv_text: text })); setReport(null); }} /></Field>{report && <div role="status" className="sales-import-report"><strong>{report.imported} imported · {report.rejected.length} rejected · {report.warnings.length} duplicate warnings</strong>{report.rejected.map(r => <p key={r.row}>Row {r.row}: {r.reason}</p>)}{report.warnings.map(r => <p key={r.row}>Row {r.row}: matching contact details already exist.</p>)}<button className="sales-button" type="button" onClick={() => download(JSON.stringify(report, null, 2), 'sales-import-report.json', 'application/json')}>Download import report</button></div>}</>}
        {['target', 'team', 'assign', 'resolve'].includes(dialog) && <Field label={dialog === 'team' ? 'Sales Manager' : dialog === 'resolve' ? 'New owner (optional)' : 'Salesperson'}><select required={dialog !== 'resolve'} {...input('salesperson_id')}><option value="">{dialog === 'resolve' ? 'Keep current owner' : 'Choose a person'}</option>{members.filter(m => !m.banned && (dialog !== 'team' || m.admin_role === 'sales_manager')).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>}
        {dialog === 'target' && <><Field label="Month" type="month" required {...input('month')} /><Field label="Wallet recharge target (₹)" type="number" min="0" step="0.01" required {...input('amount')} /></>}
        {['team', 'assign', 'discount', 'dispute', 'correction'].includes(dialog) && <Field label="Reason"><textarea required maxLength={3000} rows={3} {...input('reason')} /></Field>}
        {dialog === 'correction' && <><p className="sales-note">The original earning stays unchanged. A separate adjustment records the difference, with a full audit trail.</p><Field label="Correct total earning for this recharge (₹)" type="number" min="0" step="0.01" required {...input('corrected_amount')} /></>}
        {dialog === 'paid' && <><p className="sales-note">{form.offset ? 'Confirm this negative adjustment has been offset against an external payout, and enter the payout reference. This records an offset; it does not send money.' : 'Confirm that the money has already been transferred outside UGCAD. This records the payment; it does not send money.'}</p><Field label="Bank / UPI payment reference" type="text" required maxLength={200} {...input('reference')} /><Field label="Payment date" type="date" required max={new Date().toLocaleDateString('en-CA')} {...input('paid_date')} /></>}
        {dialog === 'discount' && <><Field label="Brand"><select required {...input('lead_id')}><option value="">Choose a brand</option>{canRequestDiscount && <option value="new">+ New brand (not signed up)</option>}{discountBrands.map(lead => <option key={lead.id} value={lead.id}>{lead.brand_name}{!lead.brand_id ? ' (not signed up)' : ''}</option>)}</select></Field>{form.lead_id === 'new' && <><Field label="New brand name" required maxLength={160} {...input('brand_name')} /><Field label="Brand signup email" type="email" required maxLength={254} {...input('email')} /><p className="sales-note">Use the email the brand will sign up with. After approval, share the discount code with them. This also saves the brand as a lead.</p></>}<Field label="Discount on UGCAD platform commission (%)" type="number" min="0" max="100" step="0.01" required {...input('percent')} /><p className="sales-note">For example, 10% off a 20% fee makes it 18%. Super Admin must approve before it applies. After approval, the brand must enter the generated discount code during signup or in Wallet to activate it.</p></>}
        {['discountDecision', 'resolve'].includes(dialog) && <Field label={dialog === 'resolve' ? 'Resolution notes' : 'Decision notes'}><textarea required={dialog === 'resolve'} rows={3} maxLength={3000} {...input('notes')} /></Field>}
        {dialog === 'dispute' && <Field label="Lead / brand"><select required {...input('lead_id')}><option value="">Choose a lead</option>{data.leads.map(l => <option value={l.id} key={l.id}>{l.brand_name}</option>)}</select></Field>}
        {dialog === 'asset' && <><Field label="Asset title" required maxLength={160} {...input('title')} /><Field label="Type"><select {...input('kind')}>{Object.entries(ASSETS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field><Field label="Upload a file (up to 25 MB)"><input type="file" accept=".pdf,.ppt,.pptx,.docx,.png,.jpg,.jpeg,.mp4,.webm" onChange={e => { const file = e.target.files[0]; if (!file) return; const upload = new FormData(); upload.append('file', file); run(async () => { const res = await axios.post(`${API}/assets/upload`, upload); setForm(f => ({ ...f, url: res.data.url })); }, 'File uploaded', false); }} /></Field><Field label="HTTPS file link" type="text" {...input('url')} /><Field label="Template / description"><textarea rows={5} maxLength={10000} {...input('content')} /></Field></>}
        {dialog === 'settings' && <><Field label="Global recharge commission (%)" type="number" min="0" max="100" step="0.01" required {...input('commission_percent')} /><Field label="Follow-up inactivity days" type="number" min="1" max="365" required {...input('inactivity_days')} /><Field label="No-recharge alert after (days)" type="number" min="1" max="365" required {...input('dormant_days')} /><Field label="Recharge email reminders"><select aria-label="Recharge email reminders" value={form.first_recharge_email_enabled ? 'on' : 'off'} onChange={e => setForm(f => ({ ...f, first_recharge_email_enabled: e.target.value === 'on' }))}><option value="off">Off</option><option value="on">Email assigned salesperson</option></select></Field><Field label="Email after no recharge for (days)" type="number" min="1" max="365" required value={form.first_recharge_email_days ?? 7} onChange={e => setForm(f => ({ ...f, first_recharge_email_days: e.target.value }))} /><p className="sales-note">When enabled, the assigned salesperson gets an email after this many days without a successful wallet recharge. The timer starts at approval for the first recharge and restarts after every successful recharge. One email per overdue recharge period. Checked hourly.</p><Field label="Low-wallet threshold (₹)" type="number" min="0" step="0.01" required {...input('low_wallet_amount')} /><p className="sales-note">Brands stay with their salesperson until a Manager or Super Admin reassigns them. Reassignment moves only future commissions.</p></>}
        {dialog === 'activity' && <><Field label="Activity type"><select {...input('kind')}>{['note', 'call', 'email', 'whatsapp', 'meeting'].map(k => <option key={k} value={k}>{k === 'whatsapp' ? 'WhatsApp (manual log)' : k.charAt(0).toUpperCase() + k.slice(1)}</option>)}</select></Field><Field label="What happened?"><textarea rows={4} required maxLength={5000} {...input('message')} /></Field><Field label="Next follow-up" type="datetime-local" {...input('next_follow_up')} /><p className="sales-note">Logging activity restarts the 60-day follow-up window.</p></>}
        {dialog === 'deleteLead' && <p>Delete <strong>{selected?.brand_name}</strong> from your leads? It will be removed from the sales pipeline and follow-up reminders. Existing brand accounts, payments and commission history will be kept.</p>}
        {dialog === 'editData' && <><LeadDataFields input={input} linked={Boolean(selected.brand_id)} />{selected.brand_id && <p className="sales-note">Brand name and contact person come from the brand's business profile.</p>}</>}
        {dialog === 'edit' && <>{form.status && <><Field label="Lead stage"><select {...input('status')}>{['submitted', 'contacted', 'demo_done', 'lost'].map(s => <option key={s} value={s}>{STAGES[s]}</option>)}</select></Field>{form.status === 'lost' && <Field label="Lost reason"><select required {...input('lost_reason')}><option value="">Choose a reason</option>{data.lost_reasons.map(r => <option key={r}>{r}</option>)}</select></Field>}</>}<Field label="Notes"><textarea rows={4} maxLength={5000} {...input('notes')} /></Field><Field label="Next follow-up" type="datetime-local" {...input('next_follow_up')} />{!form.status && <p className="sales-note">Signup, approval and recharge stages update automatically.</p>}</>}
        {!!warnings.length && <div className="sales-warning">A matching lead already exists. Submission is allowed.</div>}
        <footer className="sales-modal-foot"><button className="sales-button" type="button" onClick={close} disabled={busy}>Cancel</button><button className={`sales-button ${dialog === 'deleteLead' ? 'danger' : 'primary'}`} type="submit" disabled={busy || (dialog === 'import' && !form.csv_text)}>{busy ? 'Saving…' : dialog === 'deleteLead' ? 'Delete lead' : dialog === 'import' ? 'Import leads' : dialog === 'paid' ? 'Record payment' : dialog === 'discountDecision' ? `Confirm ${form.decision === 'approved' ? 'approval' : 'rejection'}` : 'Save'}</button></footer>
      </form>}
    </Modal>}
  </div></AdminLayout>;
}
