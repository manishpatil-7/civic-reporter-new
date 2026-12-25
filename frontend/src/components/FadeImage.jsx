import { useState } from 'react';

const DEAD_SEED_IMAGE_PATTERN =
  /^https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/sample_(?:pothole|garbage|streetlight|road|water)\.(?:jpg|jpeg|png|webp)$/i;

/**
 * Image component with 200ms fade-in transition, smooth shimmer placeholder
 * while loading, and graceful fallback slot.
 */
const FadeImage = ({
  src,
  alt = '',
  className = '',
  containerClassName = '',
  fallback = null,
  crossOrigin,
  onClick,
}) => {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  if (!src || errored || DEAD_SEED_IMAGE_PATTERN.test(src)) {
    return fallback ? (
      <div className={`w-full h-full ${containerClassName}`} onClick={onClick}>
        {fallback}
      </div>
    ) : null;
  }

  return (
    <div className={`relative w-full h-full overflow-hidden ${containerClassName}`} onClick={onClick}>
      {!loaded && <div className="absolute inset-0 shimmer" aria-hidden="true" />}
      <img
        src={src}
        alt={alt}
        crossOrigin={crossOrigin}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => setErrored(true)}
        className={`${className} transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        style={{ transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)' }}
      />
    </div>
  );
};

export default FadeImage;
