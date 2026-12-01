import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import 'leaflet/dist/leaflet.css';
import './styles/global.css';
import App from './App';
import { store, useAppSelector } from './store';
import { setupInterceptors } from './lib/api';
import { fetchMe, logout } from './store/authSlice';

// Axios reads the token from Redux and logs out on 401
setupInterceptors(
  () => store.getState().auth.token,
  () => store.dispatch(logout()),
);

// Refresh the user on page load (restores role/name after refresh)
if (store.getState().auth.token) store.dispatch(fetchMe());

/** Applies light/dark theme to <html>. */
function ThemeSync() {
  const theme = useAppSelector((s) => s.ui.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <ThemeSync />
        <App />
        <Toaster position="top-right" toastOptions={{ style: { borderRadius: 14, fontFamily: 'var(--font)', fontWeight: 600 } }} />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
