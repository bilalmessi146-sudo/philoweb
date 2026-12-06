/**
 * Ambient animated background.
 *
 * Three large, soft light fields drift slowly behind the whole app. They are
 * painted with radial gradients (no blur filters) and animated only with
 * transforms, so the effect stays smooth on phones and low-end laptops.
 */
export function AmbientBackground() {
  return (
    <div className="ambient-bg" aria-hidden="true">
      <span className="ambient-orb ambient-orb--teal" />
      <span className="ambient-orb ambient-orb--gold" />
      <span className="ambient-orb ambient-orb--cyan" />
    </div>
  );
}
