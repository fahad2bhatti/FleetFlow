import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, errorMessage } from '../lib/api';
import type { Notification } from './types';

// ---------------- notifications ----------------
interface NotificationState {
  items: Notification[];
  unread: number;
  loading: boolean;
  error: string | null;
}

export const fetchNotifications = createAsyncThunk('notifications/fetch', async (q: { limit?: number; isRead?: string } = {}, { rejectWithValue }) => {
  try {
    const res = await api.get('/notifications', { params: { limit: q.limit ?? 20, ...(q.isRead ? { isRead: q.isRead } : {}) }, silent: true });
    return { items: res.data.data as Notification[], unread: res.data.unread as number };
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

export const fetchUnread = createAsyncThunk('notifications/unread', async () => {
  const res = await api.get('/notifications/unread-count', { silent: true });
  return res.data.data.unread as number;
});

export const markRead = createAsyncThunk('notifications/markRead', async (id: number) => {
  await api.patch(`/notifications/${id}/read`);
  return id;
});

export const markAllRead = createAsyncThunk('notifications/markAll', async () => {
  await api.patch('/notifications/read-all');
});

export const deleteNotification = createAsyncThunk('notifications/delete', async (id: number) => {
  await api.delete(`/notifications/${id}`);
  return id;
});

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState: { items: [], unread: 0, loading: false, error: null } as NotificationState,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchNotifications.pending, (s) => {
      s.loading = true;
    })
      .addCase(fetchNotifications.fulfilled, (s, a) => {
        s.loading = false;
        s.items = a.payload.items;
        s.unread = a.payload.unread;
      })
      .addCase(fetchNotifications.rejected, (s, a) => {
        s.loading = false;
        s.error = String(a.payload);
      })
      .addCase(fetchUnread.fulfilled, (s, a) => {
        s.unread = a.payload;
      })
      .addCase(markRead.fulfilled, (s, a) => {
        const n = s.items.find((x) => x.id === a.payload);
        if (n && !n.isRead) {
          n.isRead = true;
          s.unread = Math.max(0, s.unread - 1);
        }
      })
      .addCase(markAllRead.fulfilled, (s) => {
        s.items.forEach((n) => (n.isRead = true));
        s.unread = 0;
      })
      .addCase(deleteNotification.fulfilled, (s, a) => {
        const n = s.items.find((x) => x.id === a.payload);
        if (n && !n.isRead) s.unread = Math.max(0, s.unread - 1);
        s.items = s.items.filter((x) => x.id !== a.payload);
      });
  },
});
export const notificationsReducer = notificationsSlice.reducer;

// ---------------- dashboard ----------------
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DashboardData = Record<string, any>;

export const fetchDashboard = createAsyncThunk('dashboard/fetch', async (_: void, { rejectWithValue }) => {
  try {
    const res = await api.get('/dashboard');
    return res.data.data as DashboardData;
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState: { data: null as DashboardData | null, loading: false, error: null as string | null },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchDashboard.pending, (s) => {
      s.loading = true;
      s.error = null;
    })
      .addCase(fetchDashboard.fulfilled, (s, a) => {
        s.loading = false;
        s.data = a.payload;
      })
      .addCase(fetchDashboard.rejected, (s, a) => {
        s.loading = false;
        s.error = String(a.payload);
      });
  },
});
export const dashboardReducer = dashboardSlice.reducer;

// ---------------- ui (theme + mobile sidebar) ----------------
type Theme = 'light' | 'dark';
const savedTheme = (() => {
  try {
    return (localStorage.getItem('fleetflow_theme') as Theme | null) ?? null;
  } catch {
    return null;
  }
})();

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    theme: (savedTheme ?? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) as Theme,
    sidebarOpen: false,
  },
  reducers: {
    toggleTheme(s) {
      s.theme = s.theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('fleetflow_theme', s.theme);
      } catch {
        /* ignore */
      }
    },
    setSidebar(s, a: { payload: boolean }) {
      s.sidebarOpen = a.payload;
    },
  },
});
export const { toggleTheme, setSidebar } = uiSlice.actions;
export const uiReducer = uiSlice.reducer;
