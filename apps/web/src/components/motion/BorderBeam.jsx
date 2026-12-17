export default function BorderBeam({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`border-beam pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <span className="border-beam-runner border-beam-top" />
      <span className="border-beam-runner border-beam-right" />
      <span className="border-beam-runner border-beam-bottom" />
      <span className="border-beam-runner border-beam-left" />
    </div>
  );
}
