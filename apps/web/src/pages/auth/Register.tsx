import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { authStore } from '../../lib/authStore';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

const Schema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});
type FormValues = z.infer<typeof Schema>;

export function Register() {
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError
  } = useForm<FormValues>({ resolver: zodResolver(Schema), defaultValues: { email: '', password: '' } });

  const onSubmit = handleSubmit(async (values: FormValues) => {
    const res = await authStore.register(values.email, values.password);
    if (!res.ok) {
      setError('root', { message: res.error || 'Registration failed' });
      return;
    }
    navigate('/profiles', { replace: true });
  });

  return (
    <section className="mx-auto max-w-sm space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Create account</h1>
        <p className="text-sm text-muted">Enter your email and a password to continue.</p>
      </header>

      <form onSubmit={onSubmit} className="card space-y-4 p-4">
        <Input
          label="Email"
          type="email"
          placeholder="you@example.com"
          {...register('email')}
          error={errors.email?.message}
        />
        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          {...register('password')}
          error={errors.password?.message}
        />
        {errors.root?.message ? <div className="text-sm text-red-400">{errors.root.message}</div> : null}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating...' : 'Create account'}
        </Button>
      </form>

      <p className="text-sm text-muted">
        Already have an account?{' '}
        <Link to="/auth/login" className="text-emerald-400 hover:text-emerald-300">
          Sign in
        </Link>
      </p>
    </section>
  );
}