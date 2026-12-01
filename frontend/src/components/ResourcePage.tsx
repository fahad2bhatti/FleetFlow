import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import type { ZodTypeAny } from 'zod';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import type { Query, Resource } from '../store/createResource';
import { can, Module } from '../lib/permissions';
import { DataTable, FilterSelect } from './DataTable';
import { EntityForm, Field } from './EntityForm';
import { ConfirmDialog, Modal, PageHeader } from './ui';

export interface Filter {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

interface Props<T extends { id: number }> {
  resource: Resource<T>;
  module: Module;
  title: string;
  subtitle?: ReactNode;
  noun: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<T, any>[];
  fields?: (editing: T | null) => Field[];
  schema?: (editing: T | null) => ZodTypeAny;
  toForm?: (row: T | null) => Record<string, unknown>;
  toPayload?: (values: Record<string, unknown>, editing: T | null) => Record<string, unknown>;
  filters?: Filter[];
  rowLink?: (row: T) => string;
  rowActions?: (row: T, reload: () => void) => ReactNode;
  headerActions?: ReactNode;
  above?: ReactNode;
  defaultQuery?: Query;
  searchPlaceholder?: string;
  canEditRow?: (row: T) => boolean;
  canDeleteRow?: (row: T) => boolean;
  createLabel?: string;
  initialHidden?: string[];
  /** Change this number to force a reload (after a custom action elsewhere). */
  reloadKey?: number;
}

/**
 * A complete list page: header, TanStack table (server-side paging/sort/search/filters),
 * create/edit modal with validation, delete confirm. Buttons follow the permission matrix.
 */
export function ResourcePage<T extends { id: number }>(p: Props<T>) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const role = useAppSelector((s) => s.auth.user?.role);
  const state = useAppSelector((s) => p.resource.select(s));
  const [params] = useSearchParams();

  // Filters can come from the URL, e.g. /expenses?status=pending
  const [query, setQuery] = useState<Query>(() => {
    const fromUrl: Query = {};
    p.filters?.forEach((fl) => {
      const v = params.get(fl.key);
      if (v) fromUrl[fl.key] = v;
    });
    return { page: 1, limit: 10, ...p.defaultQuery, ...fromUrl };
  });
  const [editing, setEditing] = useState<T | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<T | null>(null);

  const load = useCallback(() => {
    dispatch(p.resource.actions.fetchList(query));
  }, [dispatch, p.resource, query]);

  useEffect(load, [load, p.reloadKey]);

  const patch = (q: Query) => setQuery((old) => ({ ...old, ...q }));

  const canCreate = can(role, p.module, 'create') && !!p.fields;
  const canUpdate = can(role, p.module, 'update') && !!p.fields;
  const canDelete = can(role, p.module, 'delete');

  // ?new=1 opens the create form directly (used by dashboard shortcuts)
  useEffect(() => {
    if (params.get('new') === '1' && canCreate) setFormOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canCreate]);

  const columns = useMemo(() => {
    if (!canUpdate && !canDelete && !p.rowActions) return p.columns;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const actions: ColumnDef<T, any> = {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <div className="actions">
          {p.rowActions?.(row.original, load)}
          {canUpdate && (p.canEditRow?.(row.original) ?? true) && (
            <button className="btn plain icon" title="Edit" aria-label="Edit" onClick={() => { setEditing(row.original); setFormOpen(true); }}>
              <Pencil size={16} />
            </button>
          )}
          {canDelete && (p.canDeleteRow?.(row.original) ?? true) && (
            <button className="btn plain icon" title="Delete" aria-label="Delete" onClick={() => setDeleting(row.original)}>
              <Trash2 size={16} color="var(--bad)" />
            </button>
          )}
        </div>
      ),
    };
    return [...p.columns, actions];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.columns, canUpdate, canDelete, p.rowActions, load]);

  async function submit(values: Record<string, unknown>) {
    const body = p.toPayload ? p.toPayload(values, editing) : values;
    const action = editing
      ? dispatch(p.resource.actions.updateItem({ id: editing.id, body }))
      : dispatch(p.resource.actions.createItem(body));
    const res = await action;
    if (res.meta.requestStatus === 'fulfilled') {
      toast.success(editing ? `${cap(p.noun)} updated` : `${cap(p.noun)} added`);
      setFormOpen(false);
      setEditing(null);
      load();
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    const res = await dispatch(p.resource.actions.removeItem(deleting.id));
    if (res.meta.requestStatus === 'fulfilled') {
      toast.success(`${cap(p.noun)} deleted`);
      setDeleting(null);
      load();
    }
  }

  const formId = `form-${p.resource.name}`;

  return (
    <div>
      <PageHeader
        title={p.title}
        subtitle={p.subtitle}
        actions={
          <>
            {p.headerActions}
            {canCreate && (
              <button className="btn" onClick={() => { setEditing(null); setFormOpen(true); }}>
                <Plus size={18} /> {p.createLabel ?? `Add ${p.noun}`}
              </button>
            )}
          </>
        }
      />
      {p.above}
      <div className="card page-enter">
        <DataTable<T>
          data={state.items}
          columns={columns}
          meta={state.meta}
          loading={state.loading}
          query={query}
          onQueryChange={patch}
          searchPlaceholder={p.searchPlaceholder}
          onRowClick={p.rowLink ? (row) => navigate(p.rowLink!(row)) : undefined}
          initialHidden={p.initialHidden}
          filters={p.filters?.map((fl) => (
            <FilterSelect key={fl.key} label={fl.label} value={query[fl.key] as string | undefined} options={fl.options} onChange={(v) => patch({ [fl.key]: v, page: 1 })} />
          ))}
        />
      </div>

      {p.fields && p.schema && (
        <Modal
          open={formOpen}
          title={editing ? `Edit ${p.noun}` : `New ${p.noun}`}
          onClose={() => { setFormOpen(false); setEditing(null); }}
          footer={
            <>
              <button className="btn ghost" onClick={() => { setFormOpen(false); setEditing(null); }}>Cancel</button>
              <button className="btn" type="submit" form={formId} disabled={state.saving}>
                {state.saving && <span className="spin" />} {editing ? 'Save changes' : `Add ${p.noun}`}
              </button>
            </>
          }
        >
          <EntityForm
            id={formId}
            fields={p.fields(editing)}
            schema={p.schema(editing)}
            defaultValues={p.toForm ? p.toForm(editing) : ((editing as unknown as Record<string, unknown>) ?? {})}
            onSubmit={submit}
          />
        </Modal>
      )}

      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${p.noun}?`}
        text={`This cannot be undone. Records linked to it may block the delete.`}
        busy={state.saving}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
