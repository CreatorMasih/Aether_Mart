import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getOtpMode } from '../../src/common/services/otp.service';
import smsService from '../../src/common/services/sms.service';

describe('SMS & OTP Dev-Mode Safeguards (Zero External Calls)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('defaults to dev mode when NODE_ENV is not production and OTP_MODE is unset', () => {
    delete process.env.OTP_MODE;
    process.env.NODE_ENV = 'development';
    expect(getOtpMode()).toBe('dev');
  });

  it('blocks all external SMS API calls in OTP_MODE=dev and incurs zero charges', async () => {
    process.env.OTP_MODE = 'dev';
    process.env.SMS_OTP_ENABLED = 'true';
    process.env.SMS_PROVIDER = 'msg91';

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await smsService.sendOtp('+919876543210', '123456');

    expect(result.success).toBe(true);
    expect(result.provider).toBe('dev-safeguard');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('blocks external SMS API calls in production mode when SMS_OTP_ENABLED is not explicitly true', async () => {
    process.env.NODE_ENV = 'production';
    process.env.OTP_MODE = 'production';
    process.env.SMS_OTP_ENABLED = 'false';

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await smsService.sendOtp('+919876543210', '654321');

    expect(result.success).toBe(false);
    expect(result.provider).toBe('disabled');
    expect(result.error?.toLowerCase()).toContain('not configured');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('blocks external SMS API calls in local NODE_ENV=development even if OTP_MODE=production and SMS_OTP_ENABLED=true are accidentally set', async () => {
    process.env.NODE_ENV = 'development';
    process.env.OTP_MODE = 'production';
    process.env.SMS_OTP_ENABLED = 'true';

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await smsService.sendOtp('+919876543210', '654321');

    expect(result.success).toBe(false);
    expect(result.provider).toBe('disabled');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
