export default function StatusPill({ status }) {
  const label = status.charAt(0) + status.slice(1).toLowerCase();
  return <span className={`pill pill-${status.toLowerCase()}`}>{label}</span>;
}
