import { languageByName } from "../myp/prefs";

/** Bandeiras em SVG: o Windows não desenha os emojis de bandeira. */
const ART: Record<string, React.ReactNode> = {
  pt: (
    <>
      <path fill="#009b3a" d="M0 0h20v14H0z" />
      <path fill="#fedf00" d="M10 1.6 18 7l-8 5.4L2 7z" />
      <circle cx="10" cy="7" r="2.9" fill="#002776" />
    </>
  ),
  en: (
    <>
      <path fill="#fff" d="M0 0h20v14H0z" />
      <path stroke="#b22234" strokeWidth="1.1" d="M0 .55h20M0 2.7h20M0 4.85h20M0 7h20M0 9.15h20M0 11.3h20M0 13.45h20" />
      <path fill="#3c3b6e" d="M0 0h9v7.5H0z" />
      <path stroke="#fff" strokeWidth=".9" strokeDasharray=".9 1.2" d="M1 1.6h7M1 3.7h7M1 5.8h7" />
    </>
  ),
  es: (
    <>
      <path fill="#c60b1e" d="M0 0h20v14H0z" />
      <path fill="#ffc400" d="M0 3.5h20v7H0z" />
    </>
  ),
  fr: (
    <>
      <path fill="#fff" d="M0 0h20v14H0z" />
      <path fill="#0055a4" d="M0 0h6.7v14H0z" />
      <path fill="#ef4135" d="M13.3 0H20v14h-6.7z" />
    </>
  ),
  de: (
    <>
      <path d="M0 0h20v4.7H0z" />
      <path fill="#d00" d="M0 4.7h20v4.6H0z" />
      <path fill="#ffce00" d="M0 9.3h20V14H0z" />
    </>
  ),
  it: (
    <>
      <path fill="#fff" d="M0 0h20v14H0z" />
      <path fill="#009246" d="M0 0h6.7v14H0z" />
      <path fill="#ce2b37" d="M13.3 0H20v14h-6.7z" />
    </>
  ),
  jp: (
    <>
      <path fill="#fff" d="M0 0h20v14H0z" />
      <circle cx="10" cy="7" r="4.2" fill="#bc002d" />
    </>
  ),
  kr: (
    <>
      <path fill="#fff" d="M0 0h20v14H0z" />
      <path fill="#cd2e3a" d="M6.6 7a3.4 3.4 0 0 1 6.8 0z" />
      <path fill="#0047a0" d="M6.6 7a3.4 3.4 0 0 0 6.8 0z" />
      <path stroke="#000" strokeWidth="1.3" d="m2.6 4 2-2.4M15.4 1.6l2 2.4M2.6 10l2 2.4M15.4 12.4l2-2.4" />
    </>
  ),
};

export function Flag({ code }: { code: string }) {
  return (
    <svg className="flag" viewBox="0 0 20 14" width="20" height="14" aria-hidden="true">
      {ART[code]}
    </svg>
  );
}

/** Idioma de um anúncio: bandeira quando é um dos conhecidos, senão o nome. */
export function LanguageFlag({ name }: { name: string }) {
  const l = languageByName(name);
  return l ? (
    <span className="lang" role="img" aria-label={name} title={name}>
      <Flag code={l.code} />
    </span>
  ) : (
    <>{name}</>
  );
}
