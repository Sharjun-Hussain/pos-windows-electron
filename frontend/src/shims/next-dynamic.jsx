import React, { Suspense, lazy } from 'react';

export default function dynamic(loader, options = {}) {
  const LazyComponent = lazy(async () => {
    const mod = await loader();
    if (mod && typeof mod === 'object' && 'default' in mod) {
      return mod;
    }
    return { default: mod };
  });
  const Loading = options.loading;

  return function DynamicWrapper(props) {
    return (
      <Suspense fallback={Loading ? <Loading /> : null}>
        <LazyComponent {...props} />
      </Suspense>
    );
  };
}
