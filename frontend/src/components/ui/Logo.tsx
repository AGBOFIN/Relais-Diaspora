export function Logo({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/logo-relais-diaspora.png"
      width={size}
      height={size}
      alt="Logo Relais Diaspora"
      className="shrink-0"
    />
  );
}
