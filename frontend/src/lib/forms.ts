import { z } from 'zod';
import { useEffect, useState } from 'react';
import { api } from './api';

/**
 * Zod helpers for HTML forms. Inputs give strings, so these turn
 * "" into null and "12" into 12 before validating.
 */
const blankToNull = (v: unknown) => (v === '' || v === undefined ? null : v);

export const f = {
  text: (min = 1, max = 255) => z.string().trim().min(min, min > 1 ? `At least ${min} characters` : 'Required').max(max),
  optText: (max = 255) => z.preprocess(blankToNull, z.string().trim().max(max).nullable()),
  num: (min = 0) => z.preprocess((v) => (v === '' ? undefined : Number(v)), z.number({ required_error: 'Required', invalid_type_error: 'Enter a number' }).min(min)),
  optNum: (min = 0) => z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().min(min).nullable()),
  id: () => z.preprocess((v) => (v === '' ? undefined : Number(v)), z.number({ required_error: 'Choose one', invalid_type_error: 'Choose one' }).int().positive()),
  optId: () => z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().positive().nullable()),
  date: () => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date'),
  optDate: () => z.preprocess(blankToNull, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()),
  dateTime: () => z.string().min(1, 'Pick a date and time'),
  email: () => z.string().trim().toLowerCase().email('Enter a valid email'),
  optEmail: () => z.preprocess(blankToNull, z.string().trim().email('Enter a valid email').nullable()),
  select: <T extends string>(values: readonly [T, ...T[]]) => z.enum(values),
};

export interface Option {
  value: string | number;
  label: string;
}

/** Loads dropdown options from a list endpoint once (e.g. vehicle types for the vehicle form). */
export function useOptions<T>(endpoint: string, toOption: (row: T) => Option, params: Record<string, unknown> = {}, enabled = true) {
  const [options, setOptions] = useState<Option[]>([]);
  const key = JSON.stringify(params);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api
      .get(endpoint, { params: { limit: 500, ...params }, silent: true })
      .then((res) => alive && setOptions((res.data.data as T[]).map(toOption)))
      .catch(() => alive && setOptions([]));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, key, enabled]);
  return options;
}

export const enumOptions = (values: readonly string[]) =>
  values.map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1).replace(/_/g, ' ') }));
