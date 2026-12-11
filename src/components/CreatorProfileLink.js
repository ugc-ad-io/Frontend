import { useNavigate } from 'react-router-dom';
import '../styles/creator-profile-link.css';

/** A creator identity links to their public brand-facing profile. */
export default function CreatorProfileLink({ creatorId, children, name = 'creator', avatar = false, className = '' }) {
  const navigate = useNavigate();
  const classes = `ugc-creator-profile-link${avatar ? ' ugc-creator-profile-link--avatar' : ''}${className ? ` ${className}` : ''}`;
  if (!creatorId) return <span className={className}>{children}</span>;
  const href = `/dashboard/business/creator/${encodeURIComponent(creatorId)}`;
  return <a href={href} className={classes} aria-label={avatar ? `View ${name}'s profile` : undefined}
    onKeyDown={event => event.stopPropagation()}
    onClick={event => {
      event.stopPropagation();
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(href);
    }}>
    {children}
  </a>;
}
