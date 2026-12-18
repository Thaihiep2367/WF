// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] AuthPixelModal.jsx — Đăng Nhập, Đăng Ký OTP & Quên Mật Khẩu
// Kết nối trực tiếp POST /api/auth/send-otp, /register, /login, /reset-password
// ============================================================================
import React, { useEffect, useState } from 'react';
import { wordFarmApi } from '../services/wordFarmApi';
import { soundFx } from '../game/soundFx';
import PixelFxSprite from './PixelFxSprite';

export default function AuthPixelModal({ onSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const id = setInterval(() => setOtpCooldown(c => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [otpCooldown]);

  const switchMode = (nextMode) => {
    soundFx.keyClick();
    setMode(nextMode);
    setError('');
    setNotice('');
    setOtpCode('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleSendOtp = async () => {
    setError('');
    setNotice('');
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      soundFx.hurt();
      setError('Vui lòng nhập địa chỉ Email hợp lệ trước khi gửi OTP!');
      return;
    }
    setSendingOtp(true);
    soundFx.keyClick();
    try {
      const purpose = mode === 'forgot' ? 'RESET_PASSWORD' : 'REGISTER';
      const res = await wordFarmApi.sendOtp(cleanEmail, purpose);
      soundFx.harvest();
      setOtpCooldown(60);
      if (res?.deliveryMode === 'dev_preview' && res?.devOtp) {
        setNotice(`📩 [Chế độ Test chưa cấu hình SMTP] Mã OTP của bạn là: ${res.devOtp} (hiệu lực 5 phút)`);
      } else {
        setNotice(`✅ Đã gửi mã OTP 6 chữ số tới ${cleanEmail}! Vui lòng kiểm tra hộp thư (và mục Spam).`);
      }
    } catch (err) {
      soundFx.hurt();
      setError(err.message || 'Không thể gửi mã OTP, vui lòng thử lại!');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    soundFx.keyClick();
    try {
      if (mode === 'login') {
        const snap = await wordFarmApi.login(username, password);
        soundFx.harvest();
        onSuccess(snap, { isNewAccount: false });
      } else if (mode === 'register') {
        const cleanDisplay = displayName.trim().replace(/\s+/g, ' ');
        if (cleanDisplay.length < 2 || cleanDisplay.length > 24) {
          throw new Error('Vui lòng nhập Tên In-Game từ 2–24 ký tự (hiển thị trong game & Bảng Xếp Hạng)!');
        }
        if (!email.trim()) throw new Error('Vui lòng nhập Email để xác thực tài khoản!');
        if (!/^\d{6}$/.test(otpCode.trim())) throw new Error('Vui lòng nhập đủ mã OTP 6 chữ số đã gửi về Email!');
        const snap = await wordFarmApi.register(username, password, confirmPassword, email, otpCode, cleanDisplay);
        soundFx.harvest();
        onSuccess(snap, { isNewAccount: true });
      } else if (mode === 'forgot') {
        if (!email.trim()) throw new Error('Vui lòng nhập Email đã đăng ký!');
        if (!/^\d{6}$/.test(otpCode.trim())) throw new Error('Vui lòng nhập đủ mã OTP 6 chữ số!');
        const res = await wordFarmApi.resetPassword(email, otpCode, password, confirmPassword);
        soundFx.harvest();
        setMode('login');
        if (res?.username) setUsername(res.username);
        setPassword('');
        setConfirmPassword('');
        setOtpCode('');
        setNotice(`✅ Đặt lại mật khẩu thành công cho tài khoản '${res?.username || ''}'! Hãy đăng nhập bằng mật khẩu mới.`);
      }
    } catch (err) {
      soundFx.hurt();
      setError(err.message || 'Có lỗi xảy ra, vui lòng kiểm tra lại!');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" style={{ background: 'url(/assets/CaveRef/cave_entrance_forest.png) center / cover no-repeat' }}>
      <div className="pixel-panel rpg-modal-shell" style={{ width: 'min(30rem, 94vw)', maxHeight: '94vh', overflowY: 'auto', padding: '0.95rem 1.2rem 1.15rem', textAlign: 'center' }}>
        {/* Banner tiêu đề pixel RPG */}
        <div className="rpg-modal-banner" style={{ justifyContent: 'center', marginBottom: '0.75rem', padding: '0.45rem 0.65rem' }}>
          <img src="/assets/Hero2D/Farmer 2/Farmer/rotations/south-east.png" alt="Hero" style={{ width: '2.8rem', height: '2.8rem', imageRendering: 'pixelated' }} />
          <div style={{ textAlign: 'center' }}>
            <h1 className="rpg-modal-title" style={{ fontSize: '1.02rem' }}>WORD FARM PIXEL 2D</h1>
            <div className="rpg-modal-sub">Nông Trại Stardew • Chiến Đấu Học 100 Từ Vựng</div>
          </div>
          <PixelFxSprite
            imgSrc="/assets/Effect/Combat/Victory/power-star.png"
            jsonSrc="/assets/Effect/Combat/Victory/power-star.json"
            width="2.4rem"
            height="2.3rem"
            fps={24}
            loop={true}
          />
        </div>

        {/* Thanh chuyển chế độ: Đăng Nhập / Đăng Ký / Quên Mật Khẩu */}
        <div style={{ display: 'flex', gap: '0.45rem', justifyContent: 'center', marginBottom: '0.8rem', flexWrap: 'wrap' }}>
          <button type="button" className={`px-btn ${mode === 'login' ? 'px-btn--gold' : 'px-btn--wood'}`} onClick={() => switchMode('login')}>
            ĐĂNG NHẬP
          </button>
          <button type="button" className={`px-btn ${mode === 'register' ? 'px-btn--gold' : 'px-btn--wood'}`} onClick={() => switchMode('register')}>
            ĐĂNG KÝ MỚI
          </button>
          <button type="button" className={`px-btn ${mode === 'forgot' ? 'px-btn--gold' : 'px-btn--wood'}`} onClick={() => switchMode('forgot')}>
            🔑 QUÊN MẬT KHẨU
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.52rem', textAlign: 'left' }}>
          {/* Tên tài khoản (cho Đăng nhập & Đăng ký) */}
          {mode !== 'forgot' && (
            <label style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>
              TÊN TÀI KHOẢN (3–20 ký tự)
              <input className="px-input" value={username} onChange={e => setUsername(e.target.value)} placeholder="VD: trinh_pixel" autoFocus />
            </label>
          )}

          {/* Tên hiển thị In-Game (cho Đăng ký mới) */}
          {mode === 'register' && (
            <label style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>
              TÊN NHÂN VẬT IN-GAME (2–24 ký tự)
              <input
                className="px-input"
                maxLength={24}
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="VD: Hiệp Nông Dân, Bé Mèo..."
              />
            </label>
          )}

          {/* Email + nút Gửi OTP (cho Đăng ký & Quên mật khẩu) */}
          {(mode === 'register' || mode === 'forgot') && (
            <>
              <label style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>
                {mode === 'forgot' ? 'EMAIL ĐÃ ĐĂNG KÝ TÀI KHOẢN' : 'EMAIL XÁC THỰC (nhận mã OTP)'}
                <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.22rem' }}>
                  <input
                    className="px-input"
                    type="email"
                    style={{ flex: 1, marginTop: 0 }}
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="VD: tenban@gmail.com"
                    autoFocus={mode === 'forgot'}
                  />
                  <button
                    type="button"
                    className="px-btn px-btn--gold"
                    disabled={sendingOtp || otpCooldown > 0}
                    onClick={handleSendOtp}
                    style={{ whiteSpace: 'nowrap', padding: '0.35rem 0.65rem', fontSize: '0.68rem' }}
                  >
                    {sendingOtp ? 'ĐANG GỬI...' : (otpCooldown > 0 ? `GỬI LẠI (${otpCooldown}s)` : '📨 GỬI OTP')}
                  </button>
                </div>
              </label>

              <label style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>
                MÃ XÁC THỰC OTP (6 chữ số trong Email)
                <input
                  className="px-input"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Nhập 6 chữ số OTP..."
                  style={{ letterSpacing: '0.25rem', fontWeight: 700 }}
                />
              </label>
            </>
          )}

          {/* Mật khẩu */}
          <label style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>
            {mode === 'forgot' ? 'MẬT KHẨU MỚI (tối thiểu 8 ký tự)' : 'MẬT KHẨU (tối thiểu 8 ký tự)'}
            <input className="px-input" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
          </label>

          {/* Xác nhận mật khẩu */}
          {(mode === 'register' || mode === 'forgot') && (
            <label style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>
              {mode === 'forgot' ? 'XÁC NHẬN MẬT KHẨU MỚI' : 'XÁC NHẬN MẬT KHẨU'}
              <input className="px-input" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••" />
            </label>
          )}

          {notice && (
            <div style={{ background: '#dcfce7', border: '0.15rem solid #16a34a', color: '#14532d', padding: '0.45rem 0.6rem', fontSize: '0.96rem', lineHeight: 1.35 }}>
              {notice}
            </div>
          )}

          {error && (
            <div style={{ background: '#ffd6d6', border: '0.15rem solid #d64242', color: '#8f1b1b', padding: '0.4rem 0.6rem', fontSize: '0.98rem', lineHeight: 1.35 }}>
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} className="px-btn" style={{ marginTop: '0.25rem', padding: '0.58rem' }}>
            {busy
              ? 'ĐANG XỬ LÝ...'
              : (mode === 'login'
                ? 'VÀO NÔNG TRẠI [ENTER]'
                : (mode === 'register'
                  ? '✅ XÁC THỰC OTP & TẠO TÀI KHOẢN'
                  : '🔐 ĐẶT LẠI MẬT KHẨU'))}
          </button>

          {mode === 'login' && (
            <div style={{ textAlign: 'right', marginTop: '0.1rem' }}>
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#7c2d12',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-pixel-body)',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                }}
              >
                🔑 Bạn quên mật khẩu? Khôi phục qua Email OTP →
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
