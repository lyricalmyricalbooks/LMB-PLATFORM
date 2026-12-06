// The shop's public settings for a stockroom page that needs the Sales tax answers (invoices, expenses, the Tax centre).
// null while loading; {} when they couldn't be read.
import { useEffect, useState } from "react";
import { adminApi } from "../api";

export function usePublicSettings(): any {
  const [settings, setSettings] = useState<any>(null);
  useEffect(() => {
    let live = true;
    Promise.resolve(adminApi.getPublicSettings?.()).then((s) => { if (live) setSettings(s || {}); }).catch(() => { if (live) setSettings({}); });
    return () => { live = false; };
  }, []);
  return settings;
}
