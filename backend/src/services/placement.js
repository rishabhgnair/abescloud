// Pure placement functions (no DB calls) so they are easy to explain and test.

export function bestFitScore(host, vcpu, ramGb) {
  const ramRatio = (host.freeRamGb - ramGb) / host.totalRamGb;
  const cpuRatio = (host.freeVcpu - vcpu) / host.totalVcpu;
  return ramRatio + cpuRatio;
}

// Explain clearly why no host can fit the requested VM.
export function explainRejection(hosts, vcpu, ramGb) {
  const hasRam = hosts.some((h) => h.freeRamGb >= ramGb);
  const hasCpu = hosts.some((h) => h.freeVcpu >= vcpu);

  if (!hasRam && !hasCpu) {
    return `no host has ${vcpu} free vCPU and no host has ${ramGb} GB free RAM`;
  }
  if (!hasRam) {
    return `no host has ${ramGb} GB free RAM`;
  }
  if (!hasCpu) {
    return `no host has ${vcpu} free vCPU`;
  }
  return `no single host has both ${vcpu} free vCPU and ${ramGb} GB free RAM (resources are fragmented across hosts)`;
}

// Choose a host using 'best_fit' or 'first_fit'.
// Returns { host, score } or { host: null, reason }.
export function selectHost(hosts, vcpu, ramGb, policy = 'best_fit', excludeHostId = null) {
  const ordered = [...hosts].sort((a, b) => a.id - b.id);
  const candidates = excludeHostId
    ? ordered.filter((h) => h.id !== excludeHostId)
    : ordered;

  const fitting = candidates.filter((h) => h.freeVcpu >= vcpu && h.freeRamGb >= ramGb);

  if (fitting.length === 0) {
    return {
      host: null,
      reason: explainRejection(candidates, vcpu, ramGb)
    };
  }

  if (policy === 'first_fit') {
    return { host: fitting[0], score: null };
  }

  // Best-Fit: lowest leftover ratio sum; ties go to lower host id
  let best = fitting[0];
  let bestScore = bestFitScore(best, vcpu, ramGb);

  for (let i = 1; i < fitting.length; i += 1) {
    const candidate = fitting[i];
    const score = bestFitScore(candidate, vcpu, ramGb);
    const isBetter =
      score < bestScore - 1e-12 ||
      (Math.abs(score - bestScore) <= 1e-12 && candidate.id < best.id);
    if (isBetter) {
      best = candidate;
      bestScore = score;
    }
  }

  return { host: best, score: bestScore };
}
