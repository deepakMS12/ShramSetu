import { useState } from 'react';
import { Button } from './ui/button';
import { useToast } from './ui/toast';
import { download, errorText } from '@/lib/api';

/** Downloads a list as an Excel file, with the same filters as the page. */
export function ExportButton({ path, name, filters }: { path: string; name: string; filters: Record<string, string | string[] | undefined> }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { await download(path, `${name}-${new Date().toISOString().slice(0, 10)}.xlsx`, filters); } catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  };
  return <Button variant="outline" icon="Download" loading={busy} onClick={run}>Download Excel</Button>;
}
