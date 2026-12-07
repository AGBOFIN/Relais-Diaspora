export function Logo({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/logo-relais-diaspora.png"
      width={Math.round(size * 1.5)}
      height={size}
      alt="Relais Diaspora — Informer, Connecter, Accompagner"
      className="shrink-0"
    />
  );
}
