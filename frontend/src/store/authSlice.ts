import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { api, errorMessage } from '../lib/api';
import type { Role } from '../lib/permissions';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  companyId: number;
  driverId: number | null;
  company?: { id: number; name: string; code: string } | null;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
}

const STORAGE_KEY = 'fleetflow_auth';

/** Restores the session after a page refresh. */
function load(): Pick<AuthState, 'token' | 'user'> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore broken storage */
  }
  return { token: null, user: null };
}

function save(token: string | null, user: AuthUser | null) {
  try {
    if (token) localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode etc. */
  }
}

export const login = createAsyncThunk('auth/login', async (body: { email: string; password: string }, { rejectWithValue }) => {
  try {
    const res = await api.post('/login', body, { silent: true });
    return res.data.data as { token: string; user: AuthUser };
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

export const register = createAsyncThunk(
  'auth/register',
  async (body: { name: string; email: string; password: string; phone?: string; companyCode?: string }, { rejectWithValue }) => {
    try {
      const res = await api.post('/register', body, { silent: true });
      return res.data.data as { token: string; user: AuthUser };
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  },
);

/** Re-reads the user from the server (role or name may have changed). */
export const fetchMe = createAsyncThunk('auth/me', async (_: void, { rejectWithValue }) => {
  try {
    const res = await api.get('/me', { silent: true });
    return res.data.data as AuthUser;
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

export const updateProfile = createAsyncThunk('auth/updateProfile', async (body: { name?: string; phone?: string | null }, { rejectWithValue }) => {
  try {
    const res = await api.patch('/me', body);
    return res.data.data as AuthUser;
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

const initial = load();

const authSlice = createSlice({
  name: 'auth',
  initialState: { ...initial, loading: false, error: null } as AuthState,
  reducers: {
    logout(state) {
      state.token = null;
      state.user = null;
      save(null, null);
    },
    clearError(state) {
      state.error = null;
    },
  },
  extraReducers: (b) => {
    const pending = (s: AuthState) => {
      s.loading = true;
      s.error = null;
    };
    const success = (s: AuthState, a: PayloadAction<{ token: string; user: AuthUser }>) => {
      s.loading = false;
      s.token = a.payload.token;
      s.user = a.payload.user;
      save(s.token, s.user);
    };
    const failed = (s: AuthState, a: { payload: unknown }) => {
      s.loading = false;
      s.error = String(a.payload ?? 'Login failed');
    };
    b.addCase(login.pending, pending).addCase(login.fulfilled, success).addCase(login.rejected, failed);
    b.addCase(register.pending, pending).addCase(register.fulfilled, success).addCase(register.rejected, failed);
    const setUser = (s: AuthState, a: PayloadAction<AuthUser>) => {
      s.user = a.payload;
      save(s.token, s.user);
    };
    b.addCase(fetchMe.fulfilled, setUser).addCase(updateProfile.fulfilled, setUser);
  },
});

export const { logout, clearError } = authSlice.actions;
export default authSlice.reducer;
