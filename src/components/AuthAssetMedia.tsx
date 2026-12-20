import React, { useEffect, useState } from 'react';
import { resolveAuthAssetBlobUrl } from '../utils/fileUpload';

export function useAuthAssetUrl(src: string | null | undefined): string {
  const [resolved, setResolved] = useState<string>(() =>
    src && !src.startsWith('/api/uploads/') ? src : ''
  );

  useEffect(() => {
    let active = true;
    if (!src) {
      setResolved('');
      return;
    }
    if (!src.startsWith('/api/uploads/')) {
      setResolved(src);
      return;
    }
    resolveAuthAssetBlobUrl(src)
      .then((blobUrl) => {
        if (active) setResolved(blobUrl);
      })
      .catch(() => {
        if (active) setResolved('');
      });
    return () => {
      active = false;
    };
  }, [src]);

  return resolved;
}

interface AuthImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
}

export const AuthImage: React.FC<AuthImageProps> = ({ src, alt, ...rest }) => {
  const resolved = useAuthAssetUrl(src);
  if (!resolved) {
    return (
      <div
        className={`flex items-center justify-center bg-zinc-100 text-[10px] text-zinc-400 dark:bg-zinc-900 dark:text-zinc-500 ${rest.className ?? ''}`}
        aria-label={alt}
      >
        ...
      </div>
    );
  }
  return <img src={resolved} alt={alt} {...rest} />;
};

interface AuthPdfObjectProps extends Omit<React.ObjectHTMLAttributes<HTMLObjectElement>, 'data'> {
  data: string;
  fallbackText?: string;
}

export const AuthPdfObject: React.FC<AuthPdfObjectProps> = ({ data, fallbackText, ...rest }) => {
  const resolved = useAuthAssetUrl(data);
  if (!resolved) {
    return (
      <div className="flex h-full min-h-[240px] w-full items-center justify-center bg-zinc-100 text-xs text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
        {fallbackText ?? 'Memuat dokumen...'}
      </div>
    );
  }
  return (
    <object data={resolved} type="application/pdf" {...rest}>
      <p className="p-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
        {fallbackText ?? 'Pratinjau PDF tidak tersedia di browser ini.'}
      </p>
    </object>
  );
};
