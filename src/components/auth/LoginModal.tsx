import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, Lock, LogIn, Mail, User as UserIcon, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { GOOGLE_CLIENT_ID, parseJwt } from '../../utils/googleAuth';

export const LoginModal: React.FC = () => {
  const { loginWithPassword, registerUser, loginWithGoogleGIS } = useApp();
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  // Handle Google Credential Response
  const handleCredentialResponse = async (response: { credential: string }) => {
    setIsLoading(true);
    setError(null);
    try {
      const payload = parseJwt(response.credential);
      if (!payload || !payload.email) {
        setError('Không nhận được email từ tài khoản Google. Vui lòng thử lại.');
        setIsLoading(false);
        return;
      }

      const res = await loginWithGoogleGIS(
        response.credential,
        payload.email,
        payload.name,
        payload.picture
      );
      if (!res.ok) {
        setError(res.error || 'Xác thực Google thất bại.');
      }
    } catch {
      setError('Đã xảy ra lỗi khi đăng nhập bằng Google.');
    } finally {
      setIsLoading(false);
    }
  };

  // Initialize Google Identity Services
  useEffect(() => {
    let timer: number | null = null;
    let attempts = 0;

    const setupGoogle = () => {
      if (typeof window !== 'undefined' && window.google?.accounts?.id) {
        try {
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleCredentialResponse,
            auto_select: false,
            cancel_on_tap_outside: true,
          });

          if (googleBtnRef.current) {
            googleBtnRef.current.innerHTML = '';
            window.google.accounts.id.renderButton(googleBtnRef.current, {
              type: 'standard',
              theme: 'outline',
              size: 'large',
              text: 'continue_with',
              shape: 'pill',
              logo_alignment: 'left',
              width: Math.min(360, window.innerWidth - 64),
              locale: 'vi',
            });
          }
          return true;
        } catch (e) {
          console.warn('GIS render error:', e);
        }
      }
      return false;
    };

    if (!setupGoogle()) {
      timer = window.setInterval(() => {
        attempts++;
        if (setupGoogle() || attempts > 20) {
          if (timer) window.clearInterval(timer);
        }
      }, 250);
    }

    return () => {
      if (timer) window.clearInterval(timer);
    };
  }, [authMode]);

  // Handle submit Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginEmail.trim() || !loginPassword) {
      setError('Vui lòng nhập Email và Mật khẩu.');
      return;
    }

    setIsLoading(true);
    const res = await loginWithPassword(loginEmail, loginPassword);
    setIsLoading(false);
    if (!res.ok) {
      setError(res.error || 'Đăng nhập không thành công.');
    }
  };

  // Handle submit Register
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!regName.trim() || !regEmail.trim() || !regPassword) {
      setError('Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Mật khẩu phải có tối thiểu 6 ký tự.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setIsLoading(true);
    const res = await registerUser({
      name: regName.trim(),
      email: regEmail.trim().toLowerCase(),
      password: regPassword,
    });
    setIsLoading(false);
    if (!res.ok) {
      setError(res.error || 'Đăng ký không thành công.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-7 text-center bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-6 -mt-6 w-24 h-24 rounded-full bg-white/10 blur-xl pointer-events-none" />
          <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-white/25 flex items-center justify-center mx-auto mb-3 shadow-lg font-black text-2xl">
            SC
          </div>
          <h2 className="text-xl font-extrabold tracking-tight">
            {authMode === 'login' ? 'Đăng nhập Simple Chat' : 'Đăng ký tài khoản mới'}
          </h2>
          <p className="text-xs text-blue-100 mt-1">
            Ứng dụng trò chuyện & gọi thoại, gọi video HD WebRTC bảo mật
          </p>

          {/* Mode Switcher Tabs */}
          <div className="flex rounded-xl bg-black/20 p-1 mt-4 max-w-xs mx-auto border border-white/15">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setError(null);
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                authMode === 'login' ? 'bg-white text-blue-700 shadow-xs' : 'text-blue-100 hover:text-white'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setError(null);
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                authMode === 'register' ? 'bg-white text-blue-700 shadow-xs' : 'text-blue-100 hover:text-white'
              }`}
            >
              Đăng ký
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {/* LOGIN FORM */}
          {authMode === 'login' && (
            <div className="space-y-4">
              {/* Google Sign-In Official Button */}
              <div className="space-y-1.5">
                <div className="flex flex-col items-center justify-center min-h-[44px]">
                  <div ref={googleBtnRef} className="flex justify-center w-full" />
                </div>
              </div>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-200" />
                <span className="flex-shrink mx-3 text-slate-400 text-[10px] font-bold">
                  HOẶC ĐĂNG NHẬP VỚI MẬT KHẨU
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Email / Gmail <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={loginEmail}
                      onChange={(e) => {
                        setLoginEmail(e.target.value);
                        setError(null);
                      }}
                      placeholder="VD: user@gmail.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mật khẩu <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        setError(null);
                      }}
                      placeholder="Nhập mật khẩu của bạn"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <p className="text-xs text-rose-600 font-semibold bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white disabled:text-slate-400 text-xs font-extrabold flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{isLoading ? 'Đang xác thực...' : 'Đăng nhập vào hệ thống'}</span>
                </button>
              </form>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setError(null);
                  }}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Chưa có tài khoản? Đăng ký tài khoản mới ngay
                </button>
              </div>
            </div>
          )}

          {/* REGISTER FORM */}
          {authMode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Họ và tên hiển thị <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => {
                      setRegName(e.target.value);
                      setError(null);
                    }}
                    placeholder="VD: Nguyễn Văn A"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Địa chỉ Email / Gmail <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      setError(null);
                    }}
                    placeholder="VD: nguyenvana@gmail.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mật khẩu <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Xác nhận mật khẩu <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    value={regConfirmPassword}
                    onChange={(e) => {
                      setRegConfirmPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder="Nhập lại mật khẩu"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                    required
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs text-rose-600 font-semibold bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white disabled:text-slate-400 text-xs font-extrabold flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all"
              >
                <UserPlus className="w-4 h-4" />
                <span>{isLoading ? 'Đang tạo tài khoản...' : 'Tạo tài khoản & Đăng nhập ngay'}</span>
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError(null);
                  }}
                  className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                >
                  Đã có tài khoản? Đăng nhập ngay
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
