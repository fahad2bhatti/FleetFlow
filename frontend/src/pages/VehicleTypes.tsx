import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import { ResourcePage } from '../components/ResourcePage';
import { vehicleTypesRes } from '../store/resources';
import type { VehicleType } from '../store/types';
import { f } from '../lib/forms';
import { num } from '../lib/format';

const col = createColumnHelper<VehicleType>();
const columns = [
  col.accessor('name', { header: 'Name', enableSorting: true, cell: (c) => <strong>{c.getValue()}</strong> }),
  col.accessor('description', { header: 'Description', cell: (c) => c.getValue() ?? '—' }),
  col.accessor('capacityKg', { header: 'Capacity', enableSorting: true, cell: (c) => `${num(c.getValue())} kg` }),
  col.accessor('vehicleCount', { header: 'Vehicles', cell: (c) => c.getValue() ?? 0 }),
];

const schema = z.object({ name: f.text(2, 80), description: f.optText(255), capacityKg: f.num(0) });

/** Vehicle types = the "Category" entity required by the course. */
export default function VehicleTypes() {
  return (
    <ResourcePage<VehicleType>
      resource={vehicleTypesRes}
      module="vehicleTypes"
      title="Vehicle types"
      subtitle="Categories of vehicles and how much each can carry."
      noun="vehicle type"
      columns={columns}
      searchPlaceholder="Search types…"
      fields={() => [
        { name: 'name', label: 'Name', placeholder: '10-Wheeler' },
        { name: 'capacityKg', label: 'Capacity (kg)', type: 'number' },
        { name: 'description', label: 'Description', type: 'textarea' },
      ]}
      schema={() => schema}
      toForm={(r) => ({ name: r?.name ?? '', description: r?.description ?? '', capacityKg: r?.capacityKg ?? 0 })}
    />
  );
}
