import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { createPortal } from 'react-dom';
import PageModal from './PageModal';
import PhotoOrInitial from './PhotoOrInitial';
import { mediaUrl } from '../utils/mediaUrl';
import { s3Preview } from '../utils/mediaPreview';
import './BidVideoPreview.css';

export default function BidVideoPreview({ video, photo, name, initial, className, onProfile }) {
  const [open, setOpen] = useState(false);
  const [clipFailed, setClipFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  useEffect(() => { setClipFailed(false); setPosterFailed(false); }, [video]);
  const src = mediaUrl(video);
  const clip = !clipFailed && s3Preview(video, 'mp4');
  const poster = !posterFailed && s3Preview(video, 'jpg');
  const preview = clip || src;
  return (
    <>
      <button type="button" className={`${className} bid-video-preview`} aria-label={video ? `Play ${name} portfolio video` : `View ${name} profile`} onClick={() => video ? setOpen(true) : onProfile()}>
        {video ? <>
          <video src={preview.includes('#') ? preview : `${preview}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" onError={() => { if (clip) setClipFailed(true); }} />
          {poster && <img className="bid-video-still" src={poster} alt="" onError={() => setPosterFailed(true)} />}
          <span className="bid-video-play"><Play size={22} fill="currentColor" /></span>
        </> : <PhotoOrInitial src={mediaUrl(photo)} initial={initial} />}
      </button>
      {open && createPortal(
        <PageModal maxWidth={500} onClose={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={`${name} portfolio video`} className="bid-video-player">
            <video src={src} controls autoPlay playsInline aria-label={`${name} portfolio video`} />
          </div>
        </PageModal>, document.body)}
    </>
  );
}
