const labels = { submitted: 'Lead added', contacted: 'Contacted', demo_done: 'Demo done', signed_up: 'Signed up', approved: 'Approved', first_recharge: 'First recharge', repeat_recharge: 'Repeat recharge', lost: 'Lost' };
const stamp = value => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Date not recorded';

export function SalesLeadNextAction({ lead }) {
  if (!lead.brand_id || lead.status === 'lost') return null;
  if (!lead.recharge_count) {
    const approved = lead.approval_status === 'approved';
    return <p className="sales-note">{approved ? 'First recharge pending' : 'Approval pending'}{approved && lead.approved_at ? ` ? Approved on ${stamp(lead.approved_at)}` : ''}</p>;
  }
  return <p className="sales-note">{lead.recharge_count} successful {lead.recharge_count === 1 ? 'recharge' : 'recharges'}{lead.last_recharge_at ? ` ? Last recharge ${stamp(lead.last_recharge_at)}` : ''}</p>;
}

export default function SalesLeadProgress({ lead }) {
  const events = lead.milestones || [{ stage: 'submitted', at: lead.created_at }];
  return <section aria-label="Lead progress"><h3>Lead progress</h3>
    <SalesLeadNextAction lead={lead} />
    <ol className="sales-lead-progress">{events.map((event, index) => <li key={`${event.stage}-${index}`}>
      <strong>{labels[event.stage] || event.stage}</strong>
      <span>{stamp(event.at)}{event.amount != null ? ` ? ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(event.amount)}` : ''}</span>
    </li>)}</ol>
  </section>;
}
