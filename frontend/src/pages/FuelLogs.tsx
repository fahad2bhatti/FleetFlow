import { useEffect, useState } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import { ResourcePage } from '../components/ResourcePage';
import { Skeleton } from '../components/ui';
import { C, SimpleBars, TrendLine } from '../components/charts';
import { fuelRes } from '../store/resources';
import type { FuelLog, Supplier, Trip, Vehicle } from '../store/types';
import { f, useOptions } from '../lib/forms';
import { date, num, pkr, toInputDate } from '../lib/format';
import { api } from '../lib/api';

const col = createColumnHelper<FuelLog>();
const columns = [
  col.accessor('filledAt', { header: 'Date', enableSorting: true, cell: (c) => date(c.getValue()) }),
  col.display({ id: 'vehicle', header: 'Vehicle', cell: ({ row }) => <strong>{row.original.vehicle?.registrationNumber}</strong> }),
  col.accessor('litres', { header: 'Litres', enableSorting: true, cell: (c) => num(c.getValue(), 1) }),
  col.accessor('pricePerLitre', { header: 'Price / l', cell: (c) => pkr(c.getValue()) }),
  col.accessor('totalCost', { header: 'Total', enableSorting: true, cell: (c) => <b>{pkr(c.getValue())}</b> }),
  col.accessor('odometerKm', { header: 'Odometer', enableSorting: true, cell: (c) => `${num(c.getValue())} km` }),
  col.display({ id: 'supplier', header: 'Supplier', cell: ({ row }) => row.original.supplier?.name ?? '—' }),
  col.display({ id: 'trip', header: 'Trip', cell: ({ row }) => row.original.trip?.tripNumber ?? '—' }),
];

const schema = z.object({
  vehicleId: f.id(), tripId: f.optId(), supplierId: f.optId(), litres: f.num(0.1), pricePerLitre: f.num(1), odometerKm: f.num(0), filledAt: f.date(), notes: f.optText(255),
});

interface Efficiency {
  vehicles: { vehicleId: number; registrationNumber: string; kmPerLitre: number | null; km: number; litres: number; totalCost: number }[];
  monthly: { month: string; kmPerLitre: number | null; cost: number }[];
}

/** Fuel logs + fuel efficiency analytics (km per litre). */
export default function FuelLogs() {
  const vehicles = useOptions<Vehicle>('/vehicles', (v) => ({ value: v.id, label: v.registrationNumber }));
  const suppliers = useOptions<Supplier>('/suppliers', (s) => ({ value: s.id, label: s.name }), { type: 'fuel' });
  const trips = useOptions<Trip>('/trips', (t) => ({ value: t.id, label: `${t.tripNumber} · ${t.destination}` }), { limit: 200 });
  const [eff, setEff] = useState<Efficiency | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    api.get('/fuel-logs/efficiency').then((r) => setEff(r.data.data));
  }, [reload]);

  return (
    <ResourcePage<FuelLog>
      resource={fuelRes}
      module="fuelLogs"
      title="Fuel logs"
      subtitle="Every fill-up with litres, price and odometer. Efficiency is calculated from consecutive fills."
      noun="fuel log"
      createLabel="Add fill-up"
      columns={columns}
      reloadKey={reload}
      defaultQuery={{ sortBy: 'filledAt', sortOrder: 'desc' }}
      filters={[{ key: 'vehicleId', label: 'Vehicle', options: vehicles.map((v) => ({ value: String(v.value), label: v.label })) }]}
      above={
        <div className="grid c2" style={{ marginBottom: '1.1rem' }}>
          <div className="card page-enter">
            <div className="card-head"><div><h3>Fuel efficiency by vehicle</h3><p>Kilometres per litre (higher is better)</p></div></div>
            {eff ? (
              <SimpleBars horizontal data={eff.vehicles.filter((v) => v.kmPerLitre).map((v) => ({ vehicle: v.registrationNumber, kmPerLitre: v.kmPerLitre }))} x="vehicle" bars={[{ key: 'kmPerLitre', color: C.teal, name: 'km per litre' }]} height={280} />
            ) : <Skeleton rows={6} />}
          </div>
          <div className="card page-enter">
            <div className="card-head"><div><h3>Fleet average over time</h3><p>km per litre by month</p></div></div>
            {eff ? <TrendLine data={eff.monthly} x="month" y="kmPerLitre" unit="km/l" color={C.green} height={280} /> : <Skeleton rows={6} />}
          </div>
        </div>
      }
      fields={() => [
        { name: 'vehicleId', label: 'Vehicle', type: 'select', options: vehicles },
        { name: 'filledAt', label: 'Date', type: 'date' },
        { name: 'litres', label: 'Litres', type: 'number', step: '0.1' },
        { name: 'pricePerLitre', label: 'Price per litre (PKR)', type: 'number', step: '0.01' },
        { name: 'odometerKm', label: 'Odometer at fill (km)', type: 'number' },
        { name: 'supplierId', label: 'Fuel station', type: 'select', options: suppliers, placeholder: 'Unknown' },
        { name: 'tripId', label: 'Trip (optional)', type: 'select', options: trips, placeholder: 'No trip' },
        { name: 'notes', label: 'Notes' },
      ]}
      schema={() => schema}
      toPayload={(v) => {
        setTimeout(() => setReload((n) => n + 1), 400); // refresh the charts after saving
        return v;
      }}
      toForm={(r) => ({
        vehicleId: r?.vehicleId ?? '', tripId: r?.tripId ?? '', supplierId: r?.supplierId ?? '', litres: r?.litres ?? '', pricePerLitre: r?.pricePerLitre ?? 270,
        odometerKm: r?.odometerKm ?? '', filledAt: toInputDate(r?.filledAt) || toInputDate(new Date()), notes: r?.notes ?? '',
      })}
    />
  );
}
