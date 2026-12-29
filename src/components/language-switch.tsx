import { Icon } from '@/components/icons';
import { cn } from '@/lib/utils';
import { hindi, lang, setLang, type Lang } from '@/i18n';

const OPTIONS: { value: Lang; label: string }[] = [{ value: 'en', label: 'English' }, { value: 'hi', label: 'हिंदी' }];

/** English / हिंदी. Shown at the top right of the login page. */
export function LanguageSwitch({ className }: { className?: string }) {
  return (
    <div role="group" aria-label="Language" className={cn('inline-flex rounded-full border bg-card p-1 shadow-sm', className)}>
      {OPTIONS.map((o) => (
        <button key={o.value} type="button" lang={o.value} aria-pressed={lang === o.value} onClick={() => setLang(o.value)}
          className={cn('rounded-full px-3 py-1 text-sm font-medium', lang === o.value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Small button in the header that changes to the other language. */
export function LanguageButton() {
  const other = OPTIONS[hindi ? 0 : 1];
  return (
    <button type="button" lang={other.value} onClick={() => setLang(other.value)} title={hindi ? 'Use the panel in English' : 'पैनल हिंदी में देखें'}
      className="flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium hover:bg-accent">
      <Icon name="Language" size={18} className="hidden text-muted-foreground sm:block" />{other.label}
    </button>
  );
}
