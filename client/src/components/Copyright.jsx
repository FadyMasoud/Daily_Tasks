// Developer's portfolio, linked from the copyright line.
export const PORTFOLIO_URL = 'https://fadymasoud.github.io/fadyemad-portfolio/';

/**
 * "جميع الحقوق محفوظة · © FEQ · All Rights Reserved" — the whole line opens the
 * portfolio in a new tab (a big enough tap target on phones), with FEQ highlighted.
 */
export default function Copyright({ className = '' }) {
  return (
    <a
      href={PORTFOLIO_URL}
      target="_blank"
      rel="noopener noreferrer"
      title="FEQ — Portfolio"
      className={`group inline-block py-1.5 px-2 rounded-lg text-muted-foreground hover:text-foreground active:scale-95 transition ${className}`}
    >
      {/* Each language keeps its own direction, so "©" stays next to "FEQ" in RTL too. */}
      <bdi>جميع الحقوق محفوظة</bdi>
      {' · '}
      <bdi dir="ltr">
        © <span className="font-bold text-primary underline-offset-2 group-hover:underline">FEQ</span> · All Rights Reserved
      </bdi>
    </a>
  );
}
