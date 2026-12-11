import { Clock } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import CreatorGate, { GateCheck } from './CreatorGate';
import { SUPPORT_EMAIL } from './ContactSupportBox';

/**
 * "We're checking your profile" screen for a creator whose approval_status is 'pending'
 * (board C16, state 1). Props: user, onLogout.
 */
export default function CreatorPendingGate({ user, onLogout }) {
  // New accounts already have approval_status=pending, before any submission.
  // Browser Back can reach a gated tab during setup; resume the draft instead
  // of claiming that an unfinished profile is with the review team.
  if (user?.profile_completed === false) {
    return <Navigate to="/profile-setup/creator" replace />;
  }
  const email = user?.email;
  const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Question about my creator profile review')}`;
  return (
    <CreatorGate
      icon={Clock}
      chip="In review"
      title="We’re checking your profile"
      lead={`Most creator approvals are completed within 24-48 hours. We’ll email you${email ? ` at ${email}` : ''} the moment you’re live.`}
      stage={1}
      actions={(
        <>
          <a className="cui-s-btn cui-s-btn--ink" href={mailto}>Contact support</a>
          {onLogout && <button type="button" className="cui-s-btn" onClick={onLogout} data-testid="home-btn">Log out</button>}
        </>
      )}
    >
      <div className="cui-s-checks">
        <GateCheck>Your profile and videos are with our review team</GateCheck>
        <GateCheck>You don’t need to do anything else right now</GateCheck>
      </div>
    </CreatorGate>
  );
}
