import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
const schoolImage = '/icon/SMA3.jpeg';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const roleHome = (role) => {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'teacher') return '/dashboard';
  if (role === 'student') return '/dashboard-siswa';
  if (role === 'parent') return '/ortu';
  return '/login';
};

const isPathAllowedForRole = (pathname, role) => {
  if (!pathname || pathname === '/login') return false;
  if (role === 'parent') return pathname.startsWith('/ortu');
  if (pathname.startsWith('/admin')) return role === 'admin';
  if (pathname === '/b7/forum' || pathname.startsWith('/b7/forum/')) {
    return false;
  }
  if (pathname.startsWith('/b7/chat')) return ['admin', 'teacher', 'student', 'parent'].includes(role);
  if (pathname.startsWith('/b7')) return ['admin', 'teacher', 'student'].includes(role);

  if (
    role === 'teacher' && (
      pathname.startsWith('/b6') ||
      pathname.startsWith('/guru') ||
      pathname === '/dashboard' ||
      pathname.startsWith('/kelas') ||
      pathname === '/profil'
    )
  ) return true;

  if (
    role === 'student' && (
      pathname.startsWith('/siswa') ||
      pathname === '/dashboard-siswa' ||
      pathname === '/profil-siswa'
    )
  ) return true;

  return false;
};

const logo = '/icon/smantilogo.png';

function Brand() {
  return (
    <img
      src={logo}
      alt="SMANTI Connect"
      className="h-auto w-40 object-contain"
    />
  );
}

function SplitLayout({ image, children }) {
  return (
    <main className="min-h-screen bg-white font-sans lg:grid lg:grid-cols-2">
      <aside className="relative h-[24vh] min-h-44 overflow-hidden bg-[#EAEAF3] lg:h-auto lg:min-h-screen">
        <img
          src={image}
          alt="Siswa SMAN 3 Malang di lingkungan sekolah"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-[#00004D]/45 via-transparent to-[#000080]/10" />
      </aside>

      <section className="flex min-h-[76vh] items-center justify-center px-6 py-10 sm:px-12 lg:min-h-screen lg:px-16">
        <div className="w-full max-w-lg">
          {children}
        </div>
      </section>
    </main>
  );
}

function HelpText() {
  return (
    <p className="mt-6 text-center text-[18px] leading-7 text-[#000066]/70">
      Belum punya akun? Silakan hubungi{' '}
      <span className="font-semibold text-[#000080]">
        Administrator IT Sekolah
      </span>
      {' '}untuk informasi pendaftaran dan bantuan teknis.
    </p>
  );
}

function LoginForm() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [rememberMe, setRememberMe] = useState(false);

  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isAuthenticated || !user?.role) return;

    const fromPath = location.state?.from?.pathname;

    navigate(
      user.role === 'parent'
        ? '/ortu'
        : isPathAllowedForRole(fromPath, user.role)
          ? fromPath
          : roleHome(user.role),
      { replace: true },
    );
  }, [isAuthenticated, user, location.state, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    try {
      setSubmitting(true);

      const loggedUser = await login({
        identifier: identifier.trim(),
        password,
        rememberMe,
      });

      const fromPath = location.state?.from?.pathname;

      navigate(
        loggedUser.role === 'parent'
          ? '/ortu'
          : isPathAllowedForRole(fromPath, loggedUser.role)
            ? fromPath
            : roleHome(loggedUser.role),
        { replace: true },
      );
    } catch (loginError) {
      setError(
        loginError.message ||
        'Login gagal. Periksa kembali email/NIS dan kata sandi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SplitLayout image={schoolImage}>
      <div className="mx-auto max-w-lg">
        <Brand />

        <h1 className="mt-7 text-3xl font-bold leading-tight tracking-tight text-[#00004D] sm:text-4xl">
          Masuk ke Akun Anda
        </h1>

        <p className="mt-3 text-base leading-7 text-[#000066]/75 sm:text-lg">
          Selamat datang! Masukkan kredensial Anda untuk melanjutkan.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-700"
          >
            <AlertCircle className="mt-1 h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="identifier"
              className="mb-2 block text-sm font-semibold tracking-wide text-[#000066]"
            >
              EMAIL / NIS / NIP
            </label>

            <input
              id="identifier"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="Masukkan Email, NIS, atau NIP"
              className="w-full rounded-lg border border-[#8080C0]/50 bg-[#EAEAF3]/50 px-4 py-3 text-base text-[#000066] placeholder:text-[#000066]/50 transition focus:border-[#000080] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#8080C0]/20"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-semibold tracking-wide text-[#000066]"
            >
              KATA SANDI
            </label>

            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full rounded-lg border border-[#8080C0]/50 bg-[#EAEAF3]/50 px-4 py-3 pr-12 text-base text-[#000066] placeholder:text-[#000066]/50 transition focus:border-[#000080] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#8080C0]/20"
              />

              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={
                  showPassword
                    ? 'Sembunyikan kata sandi'
                    : 'Tampilkan kata sandi'
                }
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[#000066] transition hover:text-[#000080]"
              >
                {showPassword
                  ? <EyeOff size={22} />
                  : <Eye size={22} />
                }
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <label className="flex cursor-pointer items-center gap-2 text-[#000066]">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                className="h-4 w-4 rounded border-[#8080C0] accent-[#000080]"
              />
              Ingat saya
            </label>
            <Link
              to="/lupa-kata-sandi"
              className="font-semibold text-[#000066] underline underline-offset-4 transition hover:text-[#000080]"
            >
              Lupa kata sandi?
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-lg bg-[#000080] px-5 py-3 text-base font-bold text-white transition duration-200 hover:bg-[#000066] focus:outline-none focus:ring-4 focus:ring-[#8080C0]/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              'Masuk'
            )}
          </button>
        </form>

        <HelpText />
      </div>
    </SplitLayout>
  );
}

function ForgotPasswordForm() {
  return (
    <SplitLayout image={schoolImage}>
      <div className="mx-auto max-w-xl">
        <Brand />

        <h1 className="mt-7 text-4xl font-bold leading-tight tracking-tight text-[#00004D] sm:text-5xl">
          Lupa Kata Sandi
        </h1>

        <p className="mt-5 rounded-xl border-2 border-[#8080C0]/50 bg-[#EAEAF3] p-5 text-[18px] leading-8 text-[#000066]">
          Reset kata sandi otomatis belum tersedia. Silakan hubungi
          Administrator IT Sekolah untuk meminta bantuan.
        </p>

        <p className="mt-7 text-center text-[18px] leading-7 text-[#000066]/75">
          Sudah ingat kata sandi Anda?{' '}
          <Link
            to="/login"
            className="font-bold text-[#000080] underline underline-offset-4 hover:text-[#000066]"
          >
            Masuk
          </Link>
        </p>
      </div>
    </SplitLayout>
  );
}

export default function LoginPage() {
  const { pathname } = useLocation();

  if (pathname.startsWith('/lupa-kata-sandi')) return <ForgotPasswordForm />;
  return <LoginForm />;
}
