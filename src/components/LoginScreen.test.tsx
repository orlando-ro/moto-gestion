import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginScreen } from './LoginScreen';

describe('LoginScreen', () => {
  it('submits email and password in Spanish and displays errors', async () => {
    const user = userEvent.setup();
    const onSignIn = vi.fn().mockResolvedValue(undefined);
    const onGoogleSignIn = vi.fn().mockResolvedValue(undefined);

    render(
      <LoginScreen
        onSignIn={onSignIn}
        onGoogleSignIn={onGoogleSignIn}
        error="Credenciales inválidas"
      />,
    );

    expect(screen.getByText('Credenciales inválidas')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/correo/i), 'mama@ejemplo.com');
    await user.type(screen.getByLabelText(/contraseña/i), 'secreta123');
    await user.click(screen.getByRole('button', { name: /^entrar$/i }));

    expect(onSignIn).toHaveBeenCalledWith('mama@ejemplo.com', 'secreta123');
  });

  it('triggers Google Sign-In when clicking Continuar con Google', async () => {
    const user = userEvent.setup();
    const onSignIn = vi.fn().mockResolvedValue(undefined);
    const onGoogleSignIn = vi.fn().mockResolvedValue(undefined);

    render(<LoginScreen onSignIn={onSignIn} onGoogleSignIn={onGoogleSignIn} error={null} />);

    await user.click(screen.getByRole('button', { name: /continuar con google/i }));
    expect(onGoogleSignIn).toHaveBeenCalledTimes(1);
  });
});
