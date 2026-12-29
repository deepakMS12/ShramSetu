import { useRef, useState } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { Button } from './ui/button';
import { useToast } from './ui/toast';
import { Icon } from './icons';
import { del, errorText, upload } from '@/lib/api';
import { cn } from '@/lib/utils';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** The company's logo, or a building when it has none. */
export function CompanyLogo({ src, size = 40, className }: { src?: string | null; size?: number; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <span style={{ width: size, height: size }} className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary-soft text-primary', className)}>
      {src && src !== broken
        ? <img src={src} alt="" loading="lazy" onError={() => setBroken(src)} className="h-full w-full bg-white object-contain" />
        : <Icon name="Business" size={Math.round(size * 0.5)} />}
    </span>
  );
}

/** Logo with upload and remove buttons. `path` is the API address of this company's logo. */
export function LogoPicker({ src, path, refresh }: { src?: string | null; path: string; refresh: QueryKey[] }) {
  const toast = useToast();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await action();
      await Promise.all(refresh.map((queryKey) => qc.invalidateQueries({ queryKey })));
      toast.success(done);
    } catch (e) { toast.error(errorText(e)); } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  const choose = (file?: File) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) { toast.error('Choose a JPG, PNG or WebP picture.'); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error('The picture is too large (2 MB at most).'); return; }
    const form = new FormData();
    form.append('file', file);
    run(() => upload(path, form), 'Logo saved.');
  };

  return (
    <div className="flex items-center gap-4">
      <CompanyLogo src={src} size={72} className="border" />
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" icon="CloudUpload" loading={busy} onClick={() => input.current?.click()}>{src ? 'Change logo' : 'Upload logo'}</Button>
          {src && <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => run(() => del(path), 'Logo removed.')}>Remove</Button>}
        </div>
        <p className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 2 MB. Workers see it on your jobs.</p>
      </div>
      <input ref={input} type="file" accept={TYPES.join(',')} className="sr-only" tabIndex={-1} aria-label="Choose company logo" onChange={(e) => choose(e.target.files?.[0])} />
    </div>
  );
}
