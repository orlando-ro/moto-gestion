import { useState, type FormEvent } from 'react';
import { Bike, Lock } from 'lucide-react';

interface LoginScreenProps {
  onSignIn: (email: string, password: string) => Promise<void>;
  error: string | null;
}

export function LoginScreen({ onSignIn, error }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    try {
      await onSignIn(email.trim(), password);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-slate-900 px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="h-14 w-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center mb-3">
            <Bike className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Moto Gestión</h1>
          <p className="text-sm text-slate-500 mt-1">Control diario de alquiler y cobros</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1">
              Correo
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              className="w-full min-h-12 rounded-xl border border-slate-300 px-3.5 text-base focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Contraseña
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full min-h-12 rounded-xl border border-slate-300 px-3.5 text-base focus:border-slate-900 focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-12 rounded-xl bg-slate-900 text-white font-semibold text-base flex items-center justify-center gap-2 hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {submitting ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  );
}
