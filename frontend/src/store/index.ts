import { configureStore, Reducer } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import authReducer from './authSlice';
import { dashboardReducer, notificationsReducer, uiReducer } from './appSlices';
import { RESOURCES } from './resources';

const resourceReducers = Object.fromEntries(RESOURCES.map((r) => [r.name, r.reducer])) as Record<string, Reducer>;

export const store = configureStore({
  reducer: {
    auth: authReducer,
    notifications: notificationsReducer,
    dashboard: dashboardReducer,
    ui: uiReducer,
    ...resourceReducers,
  },
});

export type RootState = ReturnType<typeof store.getState> & Record<string, unknown>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
