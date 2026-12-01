import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ZodTypeAny } from 'zod';
import type { Option } from '../lib/forms';

export interface Field {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'datetime-local' | 'select' | 'textarea' | 'email' | 'password' | 'tel' | 'checkbox';
  options?: Option[];
  placeholder?: string;
  hint?: string;
  full?: boolean;
  step?: string;
  /** Hide the field (e.g. only show on create). */
  hidden?: boolean;
}

/**
 * Generic form built from a field list + a zod schema (react-hook-form).
 * The submit button lives in the modal footer and points to this form with form="id".
 */
export function EntityForm({
  id, fields, schema, defaultValues, onSubmit,
}: {
  id: string;
  fields: Field[];
  schema: ZodTypeAny;
  defaultValues: Record<string, unknown>;
  onSubmit: (values: Record<string, unknown>) => void;
}) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Record<string, unknown>>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  // Refill when switching between "new" and "edit row X"
  useEffect(() => {
    reset(defaultValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(defaultValues)]);

  return (
    <form id={id} className="form-grid" onSubmit={handleSubmit(onSubmit)} noValidate>
      {fields.filter((fl) => !fl.hidden).map((fl) => {
        const err = errors[fl.name]?.message as string | undefined;
        const common = { id: `${id}-${fl.name}`, 'aria-invalid': err ? true : undefined, ...register(fl.name) };
        if (fl.type === 'checkbox') {
          return (
            <label key={fl.name} className={`check ${fl.full ? 'full' : ''}`}>
              <input type="checkbox" {...register(fl.name)} /> {fl.label}
            </label>
          );
        }
        return (
          <label key={fl.name} className={`field ${fl.full || fl.type === 'textarea' ? 'full' : ''}`} htmlFor={common.id}>
            <span>{fl.label}</span>
            {fl.type === 'select' ? (
              <select className="input" {...common}>
                <option value="">{fl.placeholder ?? 'Choose…'}</option>
                {(fl.options ?? []).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            ) : fl.type === 'textarea' ? (
              <textarea className="input" placeholder={fl.placeholder} {...common} />
            ) : (
              <input className="input" type={fl.type ?? 'text'} step={fl.step ?? (fl.type === 'number' ? 'any' : undefined)} placeholder={fl.placeholder} {...common} />
            )}
            {err ? <small className="err">{err}</small> : fl.hint ? <small className="hint">{fl.hint}</small> : null}
          </label>
        );
      })}
    </form>
  );
}
