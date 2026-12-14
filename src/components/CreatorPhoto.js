import PhotoOrInitial from './PhotoOrInitial';
import { creatorPhotoSources } from '../utils/creatorPhoto';

/** Render inside the screen's avatar wrapper, preserving its size and styling. */
export default function CreatorPhoto({ creator, name = 'Creator' }) {
  const [src, ...fallbackSrcs] = creatorPhotoSources(creator);
  return <PhotoOrInitial src={src} fallbackSrcs={fallbackSrcs} initial={String(name).replace(/^@+/, '').charAt(0).toUpperCase() || 'C'} />;
}
