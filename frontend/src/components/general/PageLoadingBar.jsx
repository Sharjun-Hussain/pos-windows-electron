"use client";

import { useRouter } from "next/navigation";
import NextTopLoader, { useTopLoader } from "nextjs-toploader";
import { useEffect, useRef } from "react";

const pageOf = (href) => {
  const url = new URL(href, window.location.href);
  return url.origin + url.pathname;
};

/**
 * The thin bar at the top while a page opens. The library only sees clicks on
 * links, so pages opened by a button (router.push) start it here. Changing just
 * the filters in the address does not.
 */
export function PageLoadingBar() {
  const router = useRouter();
  const loader = useRef(null);
  loader.current = useTopLoader();

  useEffect(() => {
    // Next gives every component this same router object.
    const { push, replace } = router;
    const withBar = (go) => (href, options) => {
      try {
        if (pageOf(href) !== pageOf(window.location.href))
          loader.current.start();
      } catch {
        /* a wrong address: let the router deal with it */
      }
      return go(href, options);
    };
    router.push = withBar(push);
    router.replace = withBar(replace);
    return () => {
      router.push = push;
      router.replace = replace;
    };
  }, [router]);

  return (
    <NextTopLoader
      color="#059669"
      height={3}
      shadow={false}
      showSpinner={false}
      showForHashAnchor={false}
      initialPosition={0.18}
      crawlSpeed={300}
      speed={350}
      easing="cubic-bezier(0.22, 1, 0.36, 1)"
    />
  );
}
