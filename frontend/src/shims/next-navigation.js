import { useMemo } from 'react';
import { useNavigate, useLocation, useParams as rrUseParams, useSearchParams as rrUseSearchParams } from 'react-router-dom';

export function useRouter() {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      push: (href) => navigate(href),
      replace: (href) => navigate(href, { replace: true }),
      back: () => navigate(-1),
      forward: () => navigate(1),
      refresh: () => window.location.reload(),
      prefetch: () => {},
    }),
    [navigate]
  );
}

export function usePathname() {
  const { pathname } = useLocation();
  return pathname;
}

export function useSearchParams() {
  const [searchParams] = rrUseSearchParams();
  return searchParams;
}

export function useParams() {
  return rrUseParams();
}

export function redirect(url) {
  window.location.hash = `#${url.startsWith('/') ? url : `/${url}`}`;
}

export function notFound() {
  return null;
}

