import React from 'react';

// Resolve relative/root-relative image URLs against the bundle root (`import.meta.url`),
// not `window.location.pathname`, so images never 404 after navigation or `replaceState`.
const resolveImageSrc = (src) => {
  if (typeof src !== 'string') return src;
  if (/^(data:|blob:|https?:|file:)/i.test(src)) return src;
  if (!src.startsWith('/') && !src.startsWith('./')) return src;

  if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
    return src.startsWith('./') ? `/${src.slice(2)}` : src;
  }

  try {
    const bundleDir = new URL('.', import.meta.url);
    const frontendRoot = bundleDir.pathname.includes('/assets/')
      ? new URL('../', bundleDir)
      : bundleDir;
    return new URL(src.replace(/^\.?\//, ''), frontendRoot).href;
  } catch {
    return src.startsWith('/') ? `.${src}` : src;
  }
};

export default function Image({ src, alt = '', width, height, fill, priority, quality, placeholder, blurDataURL, ...props }) {
  const resolvedSrc = resolveImageSrc(src);
  const style = fill
    ? { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', ...props.style }
    : props.style;

  return <img src={resolvedSrc} alt={alt} width={width} height={height} {...props} style={style} />;
}

