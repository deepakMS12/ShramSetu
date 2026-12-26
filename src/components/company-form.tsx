import { useState } from 'react';
import { Field } from './ui/field';
import { Input, Select, Textarea } from './ui/input';
import type { Company } from '@/lib/types';
import { cityError, emailError, gstinError, mobileError, nameError } from '@/lib/validate';

export type CompanyFields = Pick<Company, 'name' | 'industry' | 'companySize' | 'about' | 'website' | 'gstin' | 'address' | 'city' | 'contactEmail' | 'contactPhone'>;

export const companyFieldsOf = (c?: Partial<Company> | null): CompanyFields => ({
  name: c?.name ?? '', industry: c?.industry ?? '', companySize: c?.companySize ?? '', about: c?.about ?? '', website: c?.website ?? '',
  gstin: c?.gstin ?? '', address: c?.address ?? '', city: c?.city ?? '', contactEmail: c?.contactEmail ?? '', contactPhone: c?.contactPhone ?? '',
});

const SIZES = ['1–10', '10–50', '50–200', '200–500', '500+'];

/** Returns field errors; an empty object means the form can be sent. */
export function companyErrors(f: CompanyFields): Partial<Record<keyof CompanyFields, string>> {
  const e: Partial<Record<keyof CompanyFields, string>> = {};
  const put = (k: keyof CompanyFields, problem?: string) => { if (problem) e[k] = problem; };
  put('name', nameError(f.name, 'company name'));
  put('city', cityError(f.city));
  put('gstin', gstinError(f.gstin));
  if (f.website && !/^https?:\/\/\S+\.\S+/.test(f.website)) e.website = 'Start with https://';
  put('contactEmail', emailError(f.contactEmail));
  put('contactPhone', mobileError(f.contactPhone));
  return e;
}

export function CompanyForm({ value, onChange, showErrors }: { value: CompanyFields; onChange: (v: CompanyFields) => void; showErrors: boolean }) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const err = companyErrors(value);
  const show = (k: keyof CompanyFields) => ((showErrors || touched[k]) ? err[k] : undefined);
  const bind = (k: keyof CompanyFields) => ({
    value: value[k], onBlur: () => setTouched((t) => ({ ...t, [k]: true })),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange({ ...value, [k]: e.target.value }),
  });
  return (
    <div className="space-y-2">
      <Field label="Company name" reserve error={show('name')}><Input {...bind('name')} maxLength={120} /></Field>
      <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        <Field label="Industry" optional><Input {...bind('industry')} placeholder="e.g. Construction" maxLength={80} /></Field>
        <Field label="Company size" optional>
          <Select {...bind('companySize')}><option value="">Not set</option>{SIZES.map((s) => <option key={s} value={s}>{s} people</option>)}</Select>
        </Field>
        <Field label="City" reserve error={show('city')}><Input {...bind('city')} maxLength={60} /></Field>
        <Field label="GSTIN" reserve optional error={show('gstin')}>
          <Input {...bind('gstin')} onChange={(e) => onChange({ ...value, gstin: e.target.value.toUpperCase().replace(/\s/g, '').slice(0, 15) })} className="font-mono uppercase" />
        </Field>
      </div>
      <Field label="Address" optional><Input {...bind('address')} maxLength={250} /></Field>
      <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        <Field label="Contact email" reserve optional error={show('contactEmail')}><Input type="email" {...bind('contactEmail')} /></Field>
        <Field label="Contact mobile" reserve optional error={show('contactPhone')}>
          <Input inputMode="tel" {...bind('contactPhone')} onChange={(e) => onChange({ ...value, contactPhone: e.target.value.replace(/[^\d+]/g, '').slice(0, 13) })} />
        </Field>
      </div>
      <Field label="Website" reserve optional error={show('website')}><Input {...bind('website')} placeholder="https://" maxLength={200} /></Field>
      <Field label="About the company" optional hint={`${value.about.length}/1000`}><Textarea {...bind('about')} maxLength={1000} /></Field>
    </div>
  );
}
