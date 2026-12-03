import { useState } from 'react';
import { Activity } from 'lucide-react';

interface MediaFrameProps {
  src?: string | null;
  alt: string;
  fallbackLabel?: string;
  className?: string;
  imgClassName?: string;
}

export function MediaFrame({
  src,
  alt,
  fallbackLabel,
  className = '',
  imgClassName = 'w-full h-full object-cover',
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-stone-100 via-orange-50/40 to-amber-50/40 text-slate-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Activity className="w-6 h-6 text-orange-700/70 mb-1.5" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-600 px-3 text-center">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-slate-100 ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    </div>
  );
}
