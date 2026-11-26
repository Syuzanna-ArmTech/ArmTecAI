// Decorative vectors only; course copy and metadata remain API-owned.
export function CatalogCourseIllustration({
  slug,
  symbol,
}: {
  slug: string;
  symbol: string;
}) {
  if (slug === 'javascript')
    return <span className="catalog-js-mark">{symbol}</span>;
  if (!['nodejs', 'reactjs', 'smm', 'graphic-design'].includes(slug))
    return <span className="catalog-js-mark">{symbol}</span>;
  return (
    <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
      {slug === 'nodejs' ? (
        <>
          <path
            className="catalog-icon-surface"
            d="m50 7 34 20v46L50 93 16 73V27Z"
          />
          <rect x="31" y="28" width="38" height="18" rx="5" />
          <rect x="31" y="54" width="38" height="18" rx="5" />
          <path d="M40 37h2m10 0h8M40 63h2m10 0h8M50 17v11m0 44v11" />
          <circle className="catalog-icon-accent" cx="50" cy="17" r="3" />
          <circle className="catalog-icon-accent" cx="50" cy="83" r="3" />
        </>
      ) : slug === 'reactjs' ? (
        <>
          <ellipse cx="50" cy="50" rx="43" ry="16" />
          <ellipse
            cx="50"
            cy="50"
            rx="43"
            ry="16"
            transform="rotate(60 50 50)"
          />
          <ellipse
            cx="50"
            cy="50"
            rx="43"
            ry="16"
            transform="rotate(120 50 50)"
          />
          <circle className="catalog-icon-accent" cx="50" cy="50" r="7" />
          <circle cx="9" cy="45" r="3" fill="currentColor" />
        </>
      ) : slug === 'smm' ? (
        <>
          <path className="catalog-icon-surface" d="m17 33 43-17v49L17 51Z" />
          <path d="M17 33H9v18h8m12 6 8 27h13L39 61M70 27l13-9m-12 24h17m-17 13 12 9" />
          <path
            className="catalog-icon-accent"
            d="M62 88V76m12 12V69m12 19V60"
          />
        </>
      ) : (
        <>
          <path className="catalog-icon-surface" d="m50 9 39 21-39 21L11 30Z" />
          <path d="m13 45 37 20 37-20m-74 15 37 20 37-20" />
          <path className="catalog-icon-accent" d="m50 23 12 7-12 7-12-7Z" />
          <circle cx="19" cy="83" r="5" />
          <rect x="72" y="79" width="10" height="10" rx="2" />
          <path d="M46 87h8m-4-4v8" />
        </>
      )}
    </svg>
  );
}
