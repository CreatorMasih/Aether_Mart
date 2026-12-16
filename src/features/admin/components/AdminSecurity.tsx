import React, { useState } from 'react';
import { ShieldCheck, Lock, Mail, KeyRound, Eye, EyeOff, Loader2, CheckCircle2, ArrowRight } from 'lucide-react';
import { authService } from '../../auth/services/auth-service';
import { useAuthStore } from '../../auth/store/auth-store';
import { useToast } from '../../../hooks/useToast';

export const AdminSecurity: React.FC = () => {
  const { user } = useAuthStore();
  const { showToast } = useToast();

  const [step, setStep] = useState<'REQUEST_OTP' | 'VERIFY_OTP' | 'DONE'>('REQUEST_OTP');
  const [currentPassword, setCurrentPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sentToEmail, setSentToEmail] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      showToast({ type: 'error', title: 'Missing Password', description: 'Please enter your current password first.' });
      return;
    }

    setIsLoading(true);
    try {
      const res = await authService.adminSendPasswordChangeOtp(currentPassword);
      setSentToEmail(res.email);
      setStep('VERIFY_OTP');
      showToast({
        type: 'success',
        title: 'OTP Sent to Email',
        description: `A 6-digit verification code has been sent to ${res.email}`,
      });
    } catch (error: any) {
      showToast({
        type: 'error',
        title: 'Failed to Send OTP',
        description: error.message || 'Could not verify current password or send OTP.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim().length !== 6) {
      showToast({ type: 'error', title: 'Invalid OTP', description: 'Please enter the 6-digit OTP sent to your email.' });
      return;
    }
    if (newPassword.length < 8) {
      showToast({ type: 'error', title: 'Weak Password', description: 'New password must be at least 8 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast({ type: 'error', title: 'Mismatch', description: 'New password and confirm password do not match.' });
      return;
    }

    setIsLoading(true);
    try {
      await authService.adminConfirmPasswordChange({
        currentPassword,
        otp: otp.trim(),
        newPassword,
      });
      setStep('DONE');
      setCurrentPassword('');
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      showToast({
        type: 'success',
        title: 'Password Updated',
        description: 'Your Admin password has been changed securely.',
      });
    } catch (error: any) {
      showToast({
        type: 'error',
        title: 'Update Failed',
        description: error.message || 'Invalid OTP or password error.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6 pb-12">
      {/* Header Card */}
      <div className="p-6 rounded-2xl border border-border-primary bg-bg-secondary shadow-subtle space-y-2">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-brand-emerald/10 text-brand-emerald">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-text-primary font-heading">Admin Security & Password</h1>
            <p className="text-xs text-text-secondary">
              Login uses Email + Password. Changing your password requires a 6-digit OTP sent to your Admin email.
            </p>
          </div>
        </div>
        <div className="pt-3 mt-3 border-t border-border-primary/60 flex items-center justify-between text-xs">
          <span className="text-text-secondary font-semibold">Registered Admin Email</span>
          <span className="font-bold text-text-primary flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5 text-brand-emerald" />
            {user?.email || 'Not configured'}
          </span>
        </div>
      </div>

      {/* Password Change Workflow */}
      <div className="p-6 rounded-2xl border border-border-primary bg-bg-secondary shadow-subtle">
        {step === 'REQUEST_OTP' && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-sm font-extrabold text-text-primary">Step 1: Verify Current Password</h2>
              <p className="text-xs text-text-secondary">
                Enter your current password to receive a 6-digit OTP on your registered Admin email.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                Current Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
                <input
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current admin password"
                  disabled={isLoading}
                  className="w-full pl-10 pr-11 py-3 border border-border-primary rounded-xl text-sm font-semibold bg-bg-tertiary text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-emerald/20 focus:border-brand-emerald"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-brand-emerald hover:bg-brand-emerald-hover text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Send OTP to Admin Email
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        )}

        {step === 'VERIFY_OTP' && (
          <form onSubmit={handleConfirmChange} className="space-y-4">
            <div className="p-3 rounded-xl bg-brand-emerald/10 border border-brand-emerald/20 text-xs text-brand-emerald font-semibold">
              A 6-digit OTP has been sent to <span className="font-extrabold">{sentToEmail}</span>. Enter it below along with your new password.
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                6-Digit Email OTP
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit OTP"
                  disabled={isLoading}
                  className="w-full pl-10 pr-4 py-3 border border-border-primary rounded-xl text-sm font-extrabold tracking-widest bg-bg-tertiary text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-emerald/20 focus:border-brand-emerald"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                New Password (min 8 chars)
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter strong new password"
                  disabled={isLoading}
                  className="w-full pl-10 pr-11 py-3 border border-border-primary rounded-xl text-sm font-semibold bg-bg-tertiary text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-emerald/20 focus:border-brand-emerald"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                Confirm New Password
              </label>
              <input
                type={showNew ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                disabled={isLoading}
                className="w-full px-4 py-3 border border-border-primary rounded-xl text-sm font-semibold bg-bg-tertiary text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-emerald/20 focus:border-brand-emerald"
              />
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep('REQUEST_OTP')}
                disabled={isLoading}
                className="px-4 py-3 rounded-xl border border-border-primary text-xs font-bold text-text-secondary hover:bg-bg-tertiary cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 py-3 rounded-xl bg-brand-emerald hover:bg-brand-emerald-hover text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify OTP & Update Password'}
              </button>
            </div>
          </form>
        )}

        {step === 'DONE' && (
          <div className="py-6 text-center space-y-4">
            <div className="h-12 w-12 rounded-full bg-brand-emerald/10 text-brand-emerald flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-text-primary">Password Changed Successfully</h3>
              <p className="text-xs text-text-secondary mt-1">
                All other active sessions have been revoked. Use your new password on your next login.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('REQUEST_OTP')}
              className="px-5 py-2.5 rounded-xl bg-bg-tertiary hover:bg-border-primary text-xs font-bold text-text-primary cursor-pointer"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminSecurity;
