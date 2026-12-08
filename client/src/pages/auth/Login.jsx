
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
  if (pathname.startsWith('/admin')) return role === 'admin';
  if (pathname.startsWith('/b7/chat')) return ['admin', 'teacher', 'student', 'parent'].includes(role);
  if (pathname.startsWith('/b7')) return ['admin', 'teacher', 'student'].includes(role);

  if (
    pathname.startsWith('/b6') ||
    pathname.startsWith('/guru') ||
    pathname === '/dashboard' ||
    pathname.startsWith('/kelas') ||
    pathname === '/profil'
  ) {
    return role === 'teacher' || role === 'admin';
  }

  if (
    pathname.startsWith('/siswa') ||
    pathname === '/dashboard-siswa' ||
    pathname === '/profil-siswa'
  ) {
    return role === 'student' || role === 'admin';
  }

  if (pathname.startsWith('/ortu')) {
    return role === 'parent' || role === 'admin';
  }
  return false;
};

const roleDetails = {
  admin: {
    role: 'admin',
    name: 'Admin',
    identifier: 'Email',
    placeholder: 'Masukkan email admin',
    forgotPath: '/lupa-kata-sandi/admin',
    image: schoolImage,
  },
  siswa: {
    role: 'student',
    name: 'Siswa',
    identifier: 'NIS / Email',
    placeholder: 'Masukkan NIS atau email akun siswa',
    forgotPath: '/lupa-kata-sandi/siswa',
    image: schoolImage,
  },
  ortu: {
    role: 'parent',
    name: 'Orang Tua',
    identifier: 'Email / NIS',
    placeholder: 'Masukkan email atau NIS siswa terdaftar',
    forgotPath: '/lupa-kata-sandi/ortu',
    image: schoolImage,
  },
  guru: {
    role: 'teacher',
    name: 'Guru',
    identifier: 'Email',
    placeholder: 'Masukkan email akun guru',
    forgotPath: '/lupa-kata-sandi/guru',
    image: schoolImage,
  },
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
    <main className="min-h-screen bg-white font-sans lg:grid lg:grid-cols-[46%_54%]">
      <aside className="relative hidden min-h-screen overflow-hidden bg-[#EAEAF3] lg:block">
        <img
          src={image}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-[#00004D]/60 via-transparent to-[#000080]/10" />
      </aside>

      <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="w-full max-w-xl">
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

function LandingPage() {
  const [activeRole, setActiveRole] = useState('siswa');

  const roleButtonClass = (role) =>
    `flex min-h-16 w-full cursor-pointer items-center justify-center rounded-xl border-2 px-5 py-4 text-center text-[18px] font-semibold transition duration-200 focus:outline-none focus:ring-4 focus:ring-[#8080C0]/30 ${
      activeRole === role
        ? 'border-[#000080] bg-[#000080] text-white hover:bg-[#000066]'
        : 'border-[#8080C0] bg-[#EAEAF3] text-[#000066] hover:border-[#000080] hover:bg-[#DCDCEC]'
    }`;

  return (
    <SplitLayout image={schoolImage}>
      <div className="mx-auto max-w-lg">
        <Brand />

        <h1 className="mt-7 text-4xl font-bold leading-tight tracking-tight text-[#00004D] sm:text-5xl">
          Selamat Datang di SMANTI Connect!
        </h1>

        <p className="mt-4 text-[18px] leading-8 text-[#000066]/75">
          Platform digital terintegrasi untuk mendukung kegiatan belajar
          mengajar dan administrasi SMAN 3 Malang.
        </p>

        <div className="mt-8 space-y-4">
          <Link
            to="/login/siswa"
            onMouseEnter={() => setActiveRole('siswa')}
            onFocus={() => setActiveRole('siswa')}
            className={roleButtonClass('siswa')}
          >
            Masuk sebagai Siswa
          </Link>

          <Link
            to="/login/ortu"
            onMouseEnter={() => setActiveRole('ortu')}
            onFocus={() => setActiveRole('ortu')}
            className={roleButtonClass('ortu')}
          >
            Masuk sebagai Orang Tua
          </Link>

          <Link
            to="/login/guru"
            onMouseEnter={() => setActiveRole('guru')}
            onFocus={() => setActiveRole('guru')}
            className={roleButtonClass('guru')}
          >
            Masuk sebagai Guru
          </Link>

          <Link
            to="/login/admin"
            onMouseEnter={() => setActiveRole('admin')}
            onFocus={() => setActiveRole('admin')}
            className={roleButtonClass('admin')}
          >
            Masuk sebagai Admin
          </Link>
        </div>

        <HelpText />
      </div>
    </SplitLayout>
  );
}

function LoginForm({ audience }) {
  const config = roleDetails[audience];

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isAuthenticated || !user?.role) return;

    const fromPath = location.state?.from?.pathname;

    navigate(
      isPathAllowedForRole(fromPath, user.role)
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
        expectedRole: config.role,
      });

      const fromPath = location.state?.from?.pathname;

      navigate(
        isPathAllowedForRole(fromPath, loggedUser.role)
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
    <SplitLayout image={config.image}>
      <div className="mx-auto max-w-xl">
        <Brand />

        <h1 className="mt-7 text-4xl font-bold leading-tight tracking-tight text-[#00004D] sm:text-5xl">
          Masuk ke Akun Anda
        </h1>

        <p className="mt-4 text-[18px] leading-8 text-[#000066]/75">
          Selamat datang! Masukkan kredensial akun{' '}
          {config.name.toLowerCase()} Anda untuk melanjutkan.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-[18px] leading-7 text-red-700"
          >
            <AlertCircle className="mt-1 h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="identifier"
              className="mb-3 block text-[18px] font-semibold tracking-wide text-[#000066]"
            >
              {config.identifier.toUpperCase()}
            </label>

            <input
              id="identifier"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder={config.placeholder}
              className="w-full rounded-xl border-2 border-[#8080C0]/50 bg-[#EAEAF3]/50 px-5 py-4 text-[18px] text-[#000066] placeholder:text-[#000066]/50 transition focus:border-[#000080] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#8080C0]/20"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-3 block text-[18px] font-semibold tracking-wide text-[#000066]"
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
                className="w-full rounded-xl border-2 border-[#8080C0]/50 bg-[#EAEAF3]/50 px-5 py-4 pr-14 text-[18px] text-[#000066] placeholder:text-[#000066]/50 transition focus:border-[#000080] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#8080C0]/20"
              />

              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={
                  showPassword
                    ? 'Sembunyikan kata sandi'
                    : 'Tampilkan kata sandi'
                }
                className="absolute inset-y-0 right-0 flex items-center px-4 text-[#000066] transition hover:text-[#000080]"
              >
                {showPassword
                  ? <EyeOff size={22} />
                  : <Eye size={22} />
                }
              </button>
            </div>
          </div>

          <div className="flex justify-end text-[18px]">
            <Link
              to={config.forgotPath}
              className="font-semibold text-[#000066] underline underline-offset-4 transition hover:text-[#000080]"
            >
              LUPA KATA SANDI?
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-16 w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-[#000080] px-5 py-4 text-[20px] font-bold text-white transition duration-200 hover:bg-[#000066] focus:outline-none focus:ring-4 focus:ring-[#8080C0]/30 disabled:cursor-not-allowed disabled:opacity-60"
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

function ForgotPasswordForm({ audience }) {
  const config = roleDetails[audience];

  return (
    <SplitLayout image={config.image}>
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
            to={`/login/${audience}`}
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

  if (pathname === '/login') return <LandingPage />;
  if (pathname === '/login/admin') return <LoginForm audience="admin" />;
  if (pathname === '/login/siswa') return <LoginForm audience="siswa" />;
  if (pathname === '/login/guru') return <LoginForm audience="guru" />;
  if (pathname === '/login/ortu') return <LoginForm audience="ortu" />;

  if (pathname === '/lupa-kata-sandi/admin') {
    return <ForgotPasswordForm audience="admin" />;
  }

  if (pathname === '/lupa-kata-sandi/siswa') {
    return <ForgotPasswordForm audience="siswa" />;
  }

  if (pathname === '/lupa-kata-sandi/guru') {
    return <ForgotPasswordForm audience="guru" />;
  }

  if (pathname === '/lupa-kata-sandi/ortu') {
    return <ForgotPasswordForm audience="ortu" />;
  }

  return <LandingPage />;
}
