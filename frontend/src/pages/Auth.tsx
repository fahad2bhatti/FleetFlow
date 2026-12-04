import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { useAppDispatch, useAppSelector } from '../store';
import { clearError, login, logout, register as registerUser } from '../store/authSlice';
import { Brand } from '../components/Logo';
import { f } from '../lib/forms';
import { homePath } from '../lib/permissions';

/** Our group members – one per role. Password = first name + 123. */
const TEAM = [
  ['Fahad', 'Super Admin', 'fahad@fleetflow.pk'],
  ['Khalil', 'Fleet Manager', 'khalil@fleetflow.pk'],
  ['Adeel', 'Dispatcher', 'adeel@fleetflow.pk'],
  ['Muhib', 'Driver', 'muhib@fleetflow.pk'],
  ['Zain', 'Maintenance', 'zain@fleetflow.pk'],
  ['Ameena', 'Accountant', 'ameena@fleetflow.pk'],
];
const passwordFor = (email: string) => `${email.split('@')[0]}123`;

function AuthArt() {
  return (
    <div className="auth-art">
      <Brand />
      <div style={{ position: 'relative', height: 220 }}>
        <div className="float-card" style={{ left: '4%', top: 10 }}>TR-1046 <span style={{ color: 'var(--info)' }}>In transit</span></div>
        <div className="float-card" style={{ right: '10%', top: 70, animationDelay: '-3s' }}>FSD-4521 available</div>
        <div className="float-card" style={{ left: '18%', top: 150, animationDelay: '-6s' }}>3 expenses to approve</div>
      </div>
      <div>
        <h2>Dispatch every trip without the phone calls.</h2>
        <p className="muted" style={{ marginTop: '1rem', maxWidth: '32rem' }}>Vehicles, drivers, deliveries, fuel and expenses in one place, with rules checked on the server.</p>
      </div>
    </div>
  );
}

const loginSchema = z.object({ email: f.email(), password: z.string().min(1, 'Enter your password') });
type LoginForm = z.infer<typeof loginSchema>;

export function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { loading, error, token, user } = useAppSelector((s) => s.auth);
  const { register, handleSubmit, setValue, formState: { errors } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });
  const fill = (email: string, password: string) => {
    setValue('email', email, { shouldDirty: true, shouldValidate: false });
    setValue('password', password, { shouldDirty: true, shouldValidate: false });
  };

  useEffect(() => {
    dispatch(clearError());
  }, [dispatch]);

  async function onSubmit(values: LoginForm) {
    const res = await dispatch(login(values));
    if (login.fulfilled.match(res)) {
      toast.success(`Welcome back, ${res.payload.user.name.split(' ')[0]}`);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : homePath(res.payload.user.role), { replace: true });
    }
  }

  return (
    <div className="auth">
      <AuthArt />
      <div className="auth-form">
        <div className="auth-card">
          <h1>Log in</h1>
          <p className="muted" style={{ margin: '.4rem 0 1.6rem' }}>Use your FleetFlow account.</p>
          {token && user && (
            <div className="callout info" style={{ marginBottom: '1.2rem', display: 'flex', flexWrap: 'wrap', gap: '.6rem', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>You are logged in as <b>{user.name}</b>.</span>
              <span style={{ display: 'flex', gap: '.4rem' }}>
                <button type="button" className="btn plain" onClick={() => navigate(homePath(user.role))}>Continue</button>
                <button type="button" className="btn" onClick={() => { dispatch(logout()); fill('', ''); }}>Log out</button>
              </span>
            </div>
          )}
          <form className="stack" onSubmit={handleSubmit(onSubmit)} noValidate>
            <label className="field">
              <span>Email</span>
              <input className="input" type="email" autoComplete="username" aria-invalid={!!errors.email} {...register('email')} />
              {errors.email && <small className="err">{errors.email.message}</small>}
            </label>
            <label className="field">
              <span>Password</span>
              <input className="input" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register('password')} />
              {errors.password && <small className="err">{errors.password.message}</small>}
            </label>
            {error && <div className="callout bad">{error}</div>}
            <button className="btn" type="submit" disabled={loading} style={{ minHeight: 48 }}>
              {loading && <span className="spin" />} Log in
            </button>
          </form>
          <p className="muted small" style={{ marginTop: '1.2rem' }}>
            New here? <Link to="/register">Create an account</Link>
          </p>
          <div className="card" style={{ marginTop: '1.4rem', padding: '1rem' }}>
            <b className="small">Team accounts (password: first name + 123)</b>
            <div className="demo-chips">
              {TEAM.map(([n, r, e]) => (
                <button key={e} type="button" className="chip-filter" title={e} onClick={() => fill(e, passwordFor(e))}>
                  {n} <span className="muted">· {r}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const registerSchema = z
  .object({
    name: f.text(2, 120),
    email: f.email(),
    phone: f.optText(30),
    companyCode: f.optText(50),
    password: z.string().min(6, 'At least 6 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
type RegisterForm = z.infer<typeof registerSchema>;

export function Register() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { loading, error } = useAppSelector((s) => s.auth);
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  useEffect(() => {
    dispatch(clearError());
  }, [dispatch]);

  async function onSubmit(v: RegisterForm) {
    const res = await dispatch(registerUser({ name: v.name, email: v.email, password: v.password, phone: v.phone ?? undefined, companyCode: v.companyCode ?? undefined }));
    if (registerUser.fulfilled.match(res)) {
      toast.success('Account created');
      navigate('/apply', { replace: true });
    }
  }

  const field = (name: keyof RegisterForm, labelText: string, type = 'text', hint?: string) => (
    <label className="field">
      <span>{labelText}</span>
      <input className="input" type={type} aria-invalid={!!errors[name]} {...register(name)} />
      {errors[name] ? <small className="err">{errors[name]?.message}</small> : hint ? <small className="hint">{hint}</small> : null}
    </label>
  );

  return (
    <div className="auth">
      <AuthArt />
      <div className="auth-form">
        <div className="auth-card">
          <h1>Create account</h1>
          <p className="muted" style={{ margin: '.4rem 0 1.6rem' }}>After you sign up, choose the post you want to apply for. The admin reviews your request and gives you a role.</p>
          <form className="stack" onSubmit={handleSubmit(onSubmit)} noValidate>
            {field('name', 'Full name')}
            {field('email', 'Email', 'email')}
            {field('phone', 'Phone (optional)', 'tel')}
            {field('companyCode', 'Company code (optional)', 'text', 'Leave empty to join the default company (FSD-LOGISTICS).')}
            {field('password', 'Password', 'password')}
            {field('confirm', 'Confirm password', 'password')}
            {error && <div className="callout bad">{error}</div>}
            <button className="btn" type="submit" disabled={loading} style={{ minHeight: 48 }}>
              {loading && <span className="spin" />} Create account
            </button>
          </form>
          <p className="muted small" style={{ marginTop: '1.2rem' }}>
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
