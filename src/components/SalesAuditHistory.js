import { useMemo, useState } from 'react';

const ACTIONS = {
  'workspace.viewed': 'Opened Sales workspace', 'analytics.viewed': 'Viewed team performance',
  'lead.deleted': 'Deleted a lead', 'lead.created': 'Added a lead', 'lead.viewed': 'Viewed a lead', 'lead.edited': 'Updated a lead',
  'leads.imported': 'Imported leads', 'leads.exported': 'Downloaded masked leads',
  'activity.logged': 'Recorded a follow-up', reassigned: 'Reassigned a brand',
  'team.changed': 'Changed Sales Manager', 'settings.changed': 'Updated Sales settings',
  'brand.priority_requested': 'Requested priority brand review', 'discount.requested': 'Requested a discount',
  'discount.activated': 'Activated a discount code', 'discount.approved': 'Approved a discount', 'discount.rejected': 'Rejected a discount',
  'commission.paid': 'Recorded a commission payment', 'commission.corrected': 'Corrected commission earnings',
  'target.changed': 'Updated a monthly target', 'asset.created': 'Added a sales asset',
  'asset.uploaded': 'Uploaded a sales file', 'asset.archived': 'Archived a sales asset',
  'dispute.opened': 'Raised an ownership dispute', 'dispute.resolved': 'Resolved an ownership dispute',
  'demo_login.changed': 'Updated the shared demo login',
};
const FIELDS = {
  brand_name: 'Brand name', deleted_at: 'Deleted on', lead_count: 'Leads visible', salesperson_id: 'Salesperson', sales_manager_id: 'Sales Manager',
  brand_id: 'Brand', imported: 'Leads imported', rejected: 'Rows skipped', count: 'Leads downloaded',
  masked: 'Private data masked', commission_percent: 'Commission rate', percent: 'Platform fee discount',
  inactivity_days: 'Follow-up inactivity window', dormant_days: 'No-recharge alert after',
  low_wallet_amount: 'Low-wallet threshold', reference: 'Payment reference', paid_date: 'Payment date',
  source: 'Lead source', from_date: 'From date', to_date: 'To date', amount: 'Amount', adjustment: 'Adjustment', month: 'Target month', period: 'Performance period',
  status: 'Lead stage', notes: 'Notes', next_follow_up: 'Next follow-up', lost_reason: 'Lost reason',
  last_activity_at: 'Last follow-up', last_activity_kind: 'Follow-up type',
  last_activity_message: 'Follow-up note', updated_at: 'Updated on',
};
const LABELS = {
  all_time: 'All time', custom: 'Custom dates', referral: 'Referral', past_client: 'Past client', cold_outreach: 'Cold outreach', event: 'Event', weekly: 'This week', monthly: 'This month', quarterly: 'This quarter', submitted: 'Submitted',
  contacted: 'Contacted', demo_done: 'Demo done', signed_up: 'Signed up', approved: 'Approved',
  first_recharge: 'First recharge', repeat_recharge: 'Repeat recharge', lost: 'Lost',
};
const stamp = value => Date.parse(value) || 0;
const date = value => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'Not set';
const day = value => { const stamp = Date.parse(value); return Number.isNaN(stamp) ? '' : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(stamp)); };
const cash = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value);

export default function SalesAuditHistory({ entries, members, leads }) {
  const [person, setPerson] = useState('');
  const [order, setOrder] = useState('newest');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const people = useMemo(() => {
    const names = new Map(members.map(member => [member.id, member.name || member.nickname || 'Team member']));
    (entries || []).forEach(entry => { if (entry.actor_id) names.set(entry.actor_id, entry.actor_name || names.get(entry.actor_id) || 'Team member'); });
    return names;
  }, [entries, members]);
  const actors = useMemo(() => [...new Set((entries || []).map(entry => entry.actor_id).filter(Boolean))]
    .map(id => [id, people.get(id)]).sort((a, b) => a[1].localeCompare(b[1])), [entries, people]);
  const brands = useMemo(() => new Map(leads.flatMap(lead => [[lead.id, lead.brand_name], ...(lead.brand_id ? [[lead.brand_id, lead.brand_name]] : [])])), [leads]);
  const actions = useMemo(() => [...new Set((entries || []).map(entry => entry.action))].map(key => [key, ACTIONS[key] || 'Updated Sales information']).sort((a, b) => a[1].localeCompare(b[1])), [entries]);
  const visible = useMemo(() => (entries || []).filter(entry => (!person || entry.actor_id === person) && (!action || entry.action === action) && (!from || day(entry.created_at) >= from) && (!to || day(entry.created_at) <= to))
    .sort((a, b) => (order === 'newest' ? stamp(b.created_at) - stamp(a.created_at) : stamp(a.created_at) - stamp(b.created_at))), [entries, person, order, action, from, to]);

  const format = (key, value, entry) => {
    if (entry.action === 'analytics.viewed' && key === 'salesperson_id' && !value) return 'All salespeople';
    if (value == null || value === '') return key.endsWith('_id') ? 'Not assigned' : 'Not set';
    if (key === 'salesperson_id' || key === 'sales_manager_id') return people.get(value) || 'Former team member';
    if (key === 'brand_id') return brands.get(value) || 'Brand';
    if (['commission_percent', 'percent'].includes(key)) return `${value}%`;
    if (['inactivity_days', 'dormant_days'].includes(key)) return `${value} days`;
    if (['amount', 'adjustment', 'low_wallet_amount'].includes(key)) return cash(Number(value));
    if (['paid_date', 'next_follow_up', 'last_activity_at', 'updated_at'].includes(key)) return date(value);
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    return LABELS[value] || (typeof value === 'object' ? 'Updated' : String(value));
  };
  const details = entry => Object.keys(FIELDS).filter(key =>
    Object.prototype.hasOwnProperty.call(entry.before || {}, key) || Object.prototype.hasOwnProperty.call(entry.after || {}, key))
    .map(key => <div key={key}><dt>{FIELDS[key]}</dt><dd>
      {Object.prototype.hasOwnProperty.call(entry.before || {}, key) && <><span>{format(key, entry.before[key], entry)}</span><span aria-label="changed to"> → </span></>}
      <strong>{format(key, entry.after?.[key], entry)}</strong>
    </dd></div>);

  return <section className="sales-panel">
    <div className="sales-panel-head sales-team-performance-head"><h2>Sales audit history</h2>
      <div className="sales-performance-controls sales-audit-filters" aria-label="Audit history filters">
        <label className="sales-field"><span>Person</span><select aria-label="Filter audit by person" value={person} onChange={event => setPerson(event.target.value)}><option value="">All people</option>{actors.map(([id, name]) => <option value={id} key={id}>{name}</option>)}</select></label>
        <label className="sales-field"><span>Sort by</span><select aria-label="Sort audit history" value={order} onChange={event => setOrder(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
        <label className="sales-field"><span>Activity</span><select aria-label="Filter audit by activity" value={action} onChange={event => setAction(event.target.value)}><option value="">All activities</option>{actions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="sales-field"><span>From date</span><input type="date" aria-label="Audit from date" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)} /></label>
        <label className="sales-field"><span>To date</span><input type="date" aria-label="Audit to date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)} /></label>
        <button className="sales-button" onClick={() => { setPerson(''); setOrder('newest'); setAction(''); setFrom(''); setTo(''); }}>Clear filters</button>
      </div>
    </div>
    {entries === null ? <p role="status">Loading audit history…</p> : <>
      <p className="sales-note" role="status">{visible.length} entries{entries.length >= 500 ? ' · Filters apply to the latest 500 entries' : ''}</p>
      {visible.length ? <div className="sales-table-wrap"><table className="sales-table sales-audit-table"><thead><tr><th>When</th><th>Person</th><th>Action</th><th>Details</th></tr></thead><tbody>{visible.map(entry => {
        const changes = details(entry);
        const target = brands.get(entry.target_id) || people.get(entry.target_id);
        return <tr key={entry.id}><td>{date(entry.created_at)}</td><td>{entry.actor_name || people.get(entry.actor_id) || 'Team member'}</td>
          <td><strong>{ACTIONS[entry.action] || 'Updated Sales information'}</strong>{target && <small>{target}</small>}</td>
          <td>{entry.reason && <p>{entry.reason}</p>}{changes.length ? <dl className="sales-audit-changes">{changes}</dl> : <span>Activity recorded.</span>}</td>
        </tr>;
      })}</tbody></table></div> : <p className="sales-empty">{entries.length ? 'No audit entries match these filters.' : 'No audit entries.'}</p>}
    </>}
  </section>;
}
