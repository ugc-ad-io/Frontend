import { useEffect, useState } from 'react';
import axios from 'axios';
import { mediaUrl } from '../utils/mediaUrl';
import './SubmissionHistory.css';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;

export default function SubmissionHistory({ dealId, creatorName }) {
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!open || !dealId) return undefined;
    let active = true;
    setLoading(true); setError(''); setVersions([]); setPreview(null);
    axios.get(`${API}/deals/${encodeURIComponent(dealId)}/detail`).then(({ data }) => {
      if (active) setVersions([...(data?.content_submission?.versions || [])].sort((a, b) => Number(b.version || 1) - Number(a.version || 1)));
    }).catch(() => { if (active) setError('Could not load submission history. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, dealId, retry]);

  return (
    <section className="submission-history" aria-label={`Submission history${creatorName ? ` for ${creatorName}` : ''}`}>
      <button type="button" className="submission-history-toggle" aria-expanded={open} onClick={() => setOpen(value => !value)}>
        {open ? 'Hide submission history' : 'View submission history'}{creatorName ? ` · ${creatorName}` : ''}
      </button>
      {open && <div>
        {!dealId ? <p>Waiting for this creator’s deal details.</p> : loading ? <p role="status">Loading submission history…</p>
          : error ? <div role="alert"><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)}>Try again</button></div>
            : versions.length === 0 ? <p>No previous submissions are available.</p> : <>
              <p>Open a version to compare it with the latest submission. Review actions apply to the latest submission above.</p>
              <ol className="submission-history-list">
                {versions.map((version, index) => {
                  const date = new Date(version.submitted_at);
                  const files = version.files?.length ? version.files : [
                    { url: version.video_url, label: 'Video' },
                    ...(version.raw_footage_url && version.raw_footage_url !== version.video_url ? [{ url: version.raw_footage_url, label: 'Raw footage' }] : []),
                  ];
                  return <li key={version.id || `${version.deliverable_index}-${version.stage}-${version.version}-${index}`}>
                    <div><strong>Version {version.version || 1}{version.stage ? ` · ${version.stage === 'raw' ? 'Raw' : version.stage === 'edited' ? 'Edited' : version.stage}` : ''}</strong>
                      <span>{String(version.status || 'Submitted').replace(/_/g, ' ')}{!Number.isNaN(date.getTime()) ? ` · ${date.toLocaleString('en-IN')}` : ''}</span></div>
                    <div className="submission-history-files">{files.filter(file => file.url).map((file, fileIndex) => (
                      <button type="button" key={`${file.url}-${fileIndex}`} onClick={() => setPreview({ url: mediaUrl(file.url), label: `Version ${version.version || 1} · ${file.label || 'Video'}`, watermark: version.watermark_protected !== false })}>
                        Open {file.label || 'video'} · v{version.version || 1}
                      </button>
                    ))}</div>
                  </li>;
                })}
              </ol>
              {preview && <div className="submission-history-preview">
                <div className="submission-history-preview-head"><strong>{preview.label}</strong><button type="button" onClick={() => setPreview(null)}>Close preview</button></div>
                <div className="submission-history-media">
                  {/\.(png|jpe?g|webp|gif)(?:[?#]|$)/i.test(preview.url) ? <img src={preview.url} alt={preview.label} />
                    : /\.(pdf|txt|docx?)(?:[?#]|$)/i.test(preview.url) ? <a href={preview.url} target="_blank" rel="noreferrer">Open file</a>
                      : <video key={preview.url} aria-label={preview.label} src={preview.url} controls playsInline preload="metadata" controlsList="nodownload" />}
                  {preview.watermark && <span className="submission-history-watermark" aria-hidden="true">UGC.ad preview</span>}
                </div>
              </div>}
            </>}
      </div>}
    </section>
  );
}
