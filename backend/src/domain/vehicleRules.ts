import { daysUntil } from './tripRules';

export interface ServiceInfo {
  nextServiceDate: string | null;
  nextServiceKm: number;
  daysLeft: number | null;
  kmLeft: number;
  isDue: boolean;
  /** true when due within the warning window (15 days or 1,000 km) */
  isDueSoon: boolean;
}

interface ServiceInput {
  odometerKm: number;
  serviceIntervalKm: number;
  serviceIntervalDays: number;
  lastServiceDate: string | null;
  lastServiceOdometerKm: number;
  purchaseDate?: string | null;
}

/** Next service = whichever comes first: last service + X km, or last service + Y days. */
export function serviceInfo(v: ServiceInput, today = new Date()): ServiceInfo {
  const nextServiceKm = (v.lastServiceOdometerKm ?? 0) + v.serviceIntervalKm;
  const kmLeft = nextServiceKm - v.odometerKm;

  const base = v.lastServiceDate ?? v.purchaseDate ?? null;
  let nextServiceDate: string | null = null;
  let daysLeft: number | null = null;
  if (base) {
    const d = new Date(base);
    d.setDate(d.getDate() + v.serviceIntervalDays);
    nextServiceDate = d.toISOString().slice(0, 10);
    daysLeft = daysUntil(d, today);
  }
  const isDue = kmLeft <= 0 || (daysLeft !== null && daysLeft <= 0);
  const isDueSoon = isDue || kmLeft <= 1000 || (daysLeft !== null && daysLeft <= 15);
  return { nextServiceDate, nextServiceKm, daysLeft, kmLeft, isDue, isDueSoon };
}
