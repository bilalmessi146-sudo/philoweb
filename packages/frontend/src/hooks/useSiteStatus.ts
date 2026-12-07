import { useEffect, useState } from 'react';

export interface SiteStatus {
  announcement: { enabled: boolean; text: string };
  maintenance: { enabled: boolean; text: string };
}

const DEFAULT_STATUS: SiteStatus = {
  announcement: { enabled: false, text: '' },
  maintenance: { enabled: false, text: '' },
};

/** Reads the public banner/maintenance state and refreshes every 3 minutes. */
export function useSiteStatus(): SiteStatus {
  const [status, setStatus] = useState<SiteStatus>(DEFAULT_STATUS);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch('/api/site/status', { credentials: 'same-origin' });
        if (!response.ok) return;
        const data = (await response.json()) as SiteStatus;
        if (!cancelled) setStatus(data);
      } catch {
        // keep previous value
      }
    };

    void load();
    const timer = window.setInterval(load, 180_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return status;
}
