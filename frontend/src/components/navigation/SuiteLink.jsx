"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { resolveSuiteUrl } from "@/lib/suiteUrls";

/**
 * Link wrapper that resolves cross-subdomain suite URLs after mount
 * (avoiding SSR/client hydration mismatches) and performs a full browser
 * navigation when crossing suite origins.
 */
export function SuiteLink({
  href = "/",
  suite,
  onClick,
  children,
  ref,
  ...props
}) {
  const [resolvedHref, setResolvedHref] = useState(href);

  useEffect(() => {
    setResolvedHref(resolveSuiteUrl(href, { suite }));
  }, [href, suite]);

  const isExternalOrigin = /^https?:\/\//i.test(resolvedHref);

  const handleClick = (event) => {
    onClick?.(event);
    if (event.defaultPrevented) return;

    // Allow modifier-clicks (new tab/window) and non-left clicks to behave natively.
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const targetUrl = resolveSuiteUrl(href, { suite });
    if (/^https?:\/\//i.test(targetUrl)) {
      event.preventDefault();
      window.location.assign(targetUrl);
    }
  };

  if (isExternalOrigin) {
    return (
      <a ref={ref} href={resolvedHref} onClick={handleClick} {...props}>
        {children}
      </a>
    );
  }

  return (
    <Link ref={ref} href={href} onClick={handleClick} {...props}>
      {children}
    </Link>
  );
}
