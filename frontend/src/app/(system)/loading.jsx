// Silent boundary for every /(system)/* route.
// Keeps streaming + error isolation with zero visual noise —
// each page's own table/page skeleton handles the design.
export default function SystemLoading() {
  return null;
}
