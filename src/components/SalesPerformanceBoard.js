import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { SalesLeadNextAction } from './SalesLeadProgress';

const cash = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value || 0));
const timestamp = value => Date.parse(value) || 0;

export default function SalesPerformanceBoard({ leads, members, stages, onOpen, canManage = true }) {
  const [search, setSearch] = useState('');
  const [person, setPerson] = useState('');
  const [order, setOrder] = useState('newest');
  const people = useMemo(() => {
    const names = new Map(members.map(member => [member.id, member.name]));
    leads.forEach(lead => { if (!names.has(lead.salesperson_id)) names.set(lead.salesperson_id, lead.salesperson_name || 'Salesperson'); });
    return [...names].sort((a, b) => a[1].localeCompare(b[1]));
  }, [leads, members]);
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    const result = leads.filter(lead => (!person || lead.salesperson_id === person) &&
      (!query || [lead.brand_name, lead.contact_person, lead.salesperson_name].some(value => String(value || '').toLowerCase().includes(query))));
    const byName = (a, b) => (a.brand_name || '').localeCompare(b.brand_name || '');
    const sorters = {
      newest: (a, b) => timestamp(b.created_at) - timestamp(a.created_at),
      oldest: (a, b) => timestamp(a.created_at) - timestamp(b.created_at),
      name_asc: byName,
      name_desc: (a, b) => byName(b, a),
      recharge_desc: (a, b) => Number(b.recharge_value || 0) - Number(a.recharge_value || 0),
      recharge_asc: (a, b) => Number(a.recharge_value || 0) - Number(b.recharge_value || 0),
      recent_activity: (a, b) => timestamp(b.last_activity_at || b.created_at) - timestamp(a.last_activity_at || a.created_at),
      next_followup: (a, b) => (timestamp(a.next_follow_up) || Infinity) - (timestamp(b.next_follow_up) || Infinity),
    };
    return result.sort((a, b) => sorters[order](a, b) || byName(a, b));
  }, [leads, search, person, order]);

  return <section className="sales-performance" aria-label="Sales performance board">
    <div className="sales-filters sales-board-filters">
      <label className="sales-search"><Search size={17} /><input aria-label="Search performance by name" placeholder={canManage ? "Search brand, contact or salesperson" : "Search brand or contact"} value={search} onChange={event => setSearch(event.target.value)} /></label>
      {canManage && <label className="sales-field"><span>Salesperson</span><select aria-label="Filter performance by salesperson" value={person} onChange={event => setPerson(event.target.value)}><option value="">All salespeople</option>{people.map(([id, name]) => <option value={id} key={id}>{name}</option>)}</select></label>}
      <label className="sales-field"><span>Sort by</span><select aria-label="Sort performance" value={order} onChange={event => setOrder(event.target.value)}>{[['newest', 'Newest first'], ['oldest', 'Oldest first'], ['name_asc', 'Name A–Z'], ['name_desc', 'Name Z–A'], ['recharge_desc', 'Highest recharge value'], ['recharge_asc', 'Lowest recharge value'], ['recent_activity', 'Recent follow-up activity'], ['next_followup', 'Next follow-up due']].map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
      {(search || person || order !== 'newest') && <button className="sales-link" onClick={() => { setSearch(''); setPerson(''); setOrder('newest'); }}>Clear filters</button>}
    </div>
    <p className="sales-note" role="status">{visible.length} of {leads.length} leads · All stages · Scroll across to see the full pipeline</p>
    <div className="sales-board" tabIndex={0} role="region" aria-label="Lead stages">
      {Object.entries(stages).map(([stage, label]) => {
        const cards = visible.filter(lead => lead.status === stage);
        return <section className="sales-board-column" aria-label={`${label} stage`} key={stage}>
          <header><h3>{label}</h3><span>{cards.length} {cards.length === 1 ? 'lead' : 'leads'}</span><strong>{cash(cards.reduce((sum, lead) => sum + Number(lead.recharge_value || 0), 0))}</strong></header>
          <div className="sales-board-cards">{cards.length ? cards.map(lead => <button className="sales-board-card" key={lead.id} onClick={() => onOpen(lead)}>
            <strong>{lead.brand_name}</strong><span>Salesperson: {lead.salesperson_name || 'Unassigned'}</span>
            <small>Contact: {lead.contact_person || 'Not provided'}</small>
            <b>{cash(lead.recharge_value)} recharged</b>
            <SalesLeadNextAction lead={lead} />
            <small>Added {new Date(lead.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</small>
            {lead.next_follow_up && <small className={lead.follow_up_due ? 'sales-warning' : ''}>Follow-up {new Date(lead.next_follow_up).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</small>}
          </button>) : <p className="sales-board-empty">No leads in this stage</p>}</div>
        </section>;
      })}
    </div>
  </section>;
}
