export default function RatesBadge({ config }) {
  if (!config) return null;
  return (
    <div style={{ fontSize: '0.82rem', color: '#4a5568', marginBottom: '0.75rem' }}>
      Cluster: <strong>{config.hostCount} hosts</strong> ({config.hostPhysicalCores} cores →{' '}
      {config.hostVcpu} vCPU @ {config.cpuOvercommit}×, {config.hostRamGb} GB RAM) · Pricing:{' '}
      <strong>₹{config.pricePerVcpuHour}/vCPU-hr</strong>,{' '}
      <strong>₹{config.pricePerRamGbHour}/GB-hr</strong>
    </div>
  );
}
