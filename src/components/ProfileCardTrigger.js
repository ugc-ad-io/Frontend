import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import '../styles/creator-profile-link.css';

export default function ProfileCardTrigger({ id, name, avatar, children, card, href, className = '', open, setOpen }) {
  const trigger = useRef(null);
  const dialog = useRef(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    dialog.current?.querySelector('button, a[href], input, [tabindex="0"]')?.focus();
    const close = (event) => {
      if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); }
      if (event.key === 'Tab') {
        const items = [...(dialog.current?.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), textarea, select, [tabindex="0"]') || [])];
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', close, true);
    return () => { document.removeEventListener('keydown', close, true); previous?.focus?.(); };
  }, [open, setOpen]);
  if (!id) return children;
  const Tag = href ? 'a' : 'button';
  return <>
    <Tag ref={trigger} href={href} type={href ? undefined : 'button'} className={`ugc-creator-profile-link ugc-profile-trigger${avatar ? ' ugc-creator-profile-link--avatar' : ''} ${className}`} aria-label={avatar ? `View ${name}'s profile` : undefined} aria-haspopup="dialog" aria-expanded={open}
      onKeyDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); if (href && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return; event.preventDefault(); setOpen(true); }}>{children}</Tag>
    {open && createPortal(<div ref={dialog} role="dialog" aria-modal="true" aria-label={`${name} profile`} onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>{card}</div>, document.body)}
  </>;
}
