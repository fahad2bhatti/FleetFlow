import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, errorMessage } from '../lib/api';

/**
 * Builds a Redux slice + async thunks for one REST resource.
 * Every list page (vehicles, drivers, trips, ...) gets the same
 * loading / error / pagination state without repeating code.
 */
export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type Query = Record<string, string | number | boolean | undefined | null>;

export interface ResourceState<T> {
  items: T[];
  meta: PageMeta;
  /** Extra fields some lists return (e.g. expense totals). */
  extra: Record<string, unknown>;
  current: T | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  lastQuery: Query;
}

const clean = (q: Query) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== '' && v !== undefined && v !== null));

export function createResource<T extends { id: number }>(name: string, endpoint: string) {
  const fetchList = createAsyncThunk(`${name}/fetchList`, async (query: Query = {}, { rejectWithValue }) => {
    try {
      const res = await api.get(endpoint, { params: clean(query) });
      const { data, meta, success: _s, ...extra } = res.data;
      return { data: data as T[], meta: meta as PageMeta, extra, query };
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  });

  const fetchOne = createAsyncThunk(`${name}/fetchOne`, async (arg: { id: number | string; path?: string }, { rejectWithValue }) => {
    try {
      const res = await api.get(`${endpoint}/${arg.id}${arg.path ?? ''}`);
      return res.data.data as T;
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  });

  const createItem = createAsyncThunk(`${name}/create`, async (body: Record<string, unknown>, { rejectWithValue }) => {
    try {
      const res = await api.post(endpoint, body);
      return res.data.data as T;
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  });

  const updateItem = createAsyncThunk(`${name}/update`, async (arg: { id: number; body: Record<string, unknown> }, { rejectWithValue }) => {
    try {
      const res = await api.patch(`${endpoint}/${arg.id}`, arg.body);
      return res.data.data as T;
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  });

  const removeItem = createAsyncThunk(`${name}/remove`, async (id: number, { rejectWithValue }) => {
    try {
      await api.delete(`${endpoint}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  });

  const initialState: ResourceState<T> = {
    items: [],
    meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
    extra: {},
    current: null,
    loading: false,
    saving: false,
    error: null,
    lastQuery: {},
  };

  const slice = createSlice({
    name,
    initialState,
    reducers: {
      clearCurrent(state) {
        state.current = null;
      },
      /** Replace one row after a custom action (e.g. trip status change). */
      upsert(state, action: { payload: T }) {
        const i = state.items.findIndex((x) => (x as T).id === action.payload.id);
        if (i >= 0) (state.items as T[])[i] = action.payload;
        if (state.current && (state.current as T).id === action.payload.id) state.current = action.payload as never;
      },
    },
    extraReducers: (b) => {
      b.addCase(fetchList.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
        .addCase(fetchList.fulfilled, (s, a) => {
          s.loading = false;
          s.items = a.payload.data as never;
          s.meta = a.payload.meta ?? s.meta;
          s.extra = a.payload.extra;
          s.lastQuery = a.payload.query;
        })
        .addCase(fetchList.rejected, (s, a) => {
          s.loading = false;
          s.error = String(a.payload);
        })
        .addCase(fetchOne.pending, (s) => {
          s.loading = true;
          s.error = null;
        })
        .addCase(fetchOne.fulfilled, (s, a) => {
          s.loading = false;
          s.current = a.payload as never;
        })
        .addCase(fetchOne.rejected, (s, a) => {
          s.loading = false;
          s.error = String(a.payload);
        });
      for (const thunk of [createItem, updateItem, removeItem]) {
        b.addCase(thunk.pending, (s) => {
          s.saving = true;
        });
        b.addCase(thunk.rejected, (s, a) => {
          s.saving = false;
          s.error = String(a.payload);
        });
      }
      b.addCase(createItem.fulfilled, (s, a) => {
        s.saving = false;
        s.items = [a.payload, ...s.items] as never;
        s.meta.total += 1;
      })
        .addCase(updateItem.fulfilled, (s, a) => {
          s.saving = false;
          s.items = s.items.map((x) => ((x as T).id === a.payload.id ? a.payload : x)) as never;
          if (s.current && (s.current as T).id === a.payload.id) s.current = { ...(s.current as object), ...a.payload } as never;
        })
        .addCase(removeItem.fulfilled, (s, a) => {
          s.saving = false;
          s.items = s.items.filter((x) => (x as T).id !== a.payload) as never;
          s.meta.total = Math.max(0, s.meta.total - 1);
        });
    },
  });

  return {
    name,
    endpoint,
    reducer: slice.reducer,
    actions: { ...slice.actions, fetchList, fetchOne, createItem, updateItem, removeItem },
    select: (state: Record<string, unknown>) => state[name] as ResourceState<T>,
  };
}

export type Resource<T extends { id: number }> = ReturnType<typeof createResource<T>>;
