export interface AdminAuthStatus {
  initialized: boolean;
  envConfigured: boolean;
  twoFactorEnabled: boolean;
  emailDeliveryConfigured: boolean;
  emailProvider: 'resend' | 'emailjs' | 'none';
  authenticated: boolean;
  lockoutSeconds: number;
  username?: string;
}

export type AdminLoginResult =
  | {
      ok: true;
      requiresTwoFactor: false;
      token: string;
      username: string;
      envConfigured: boolean;
    }
  | {
      ok: true;
      requiresTwoFactor: true;
      challengeId: string;
      emailSent: boolean;
      previewCode?: string;
      message: string;
    };

export interface AdminTwoFactorVerifyResult {
  ok: true;
  token: string;
  username: string;
  envConfigured: boolean;
}

export interface AdminVerifyResult {
  ok: true;
  username: string;
  envConfigured: boolean;
  twoFactorEnabled: boolean;
  emailDeliveryConfigured: boolean;
  emailProvider: 'resend' | 'emailjs' | 'none';
}

export interface AdminTwoFactorToggleResult {
  ok: true;
  twoFactorEnabled: boolean;
  message: string;
}

export interface AdminChangePasswordResult {
  ok: true;
  message: string;
}

export interface AdminForgotPasswordResult {
  ok: true;
  email: string;
  emailSent: boolean;
  message: string;
}

export interface AdminResetPasswordResult {
  ok: true;
  message: string;
}

export const AUTH_CONNECTION_ERROR_MESSAGE =
  'Unable to connect to authentication server. Please check your connection.';

export class AdminAuthError extends Error {
  status: number;
  retryAfterSeconds?: number;
  remainingAttempts?: number;

  constructor(
    message: string,
    status = 0,
    retryAfterSeconds?: number,
    remainingAttempts?: number
  ) {
    super(message);
    this.name = 'AdminAuthError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
    this.remainingAttempts = remainingAttempts;
  }
}

const REQUEST_TIMEOUT_MS = 8000;

function getClientDeviceInfo(): string {
  if (typeof navigator !== 'undefined' && navigator.userAgent) {
    return navigator.userAgent;
  }
  return 'Unknown Browser / Device';
}

async function requestAuthJson<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });

    if (response.status >= 500) {
      throw new AdminAuthError(AUTH_CONNECTION_ERROR_MESSAGE, response.status);
    }

    let payload: Record<string, unknown> | null = null;
    try {
      payload = (await response.json()) as Record<string, unknown>;
    } catch {
      throw new AdminAuthError(AUTH_CONNECTION_ERROR_MESSAGE, response.status);
    }

    if (!response.ok) {
      const errorMsg =
        typeof payload?.error === 'string' && payload.error.trim()
          ? payload.error
          : 'Authentication request failed.';
      const retryAfterSeconds =
        typeof payload?.retryAfterSeconds === 'number'
          ? payload.retryAfterSeconds
          : undefined;
      const remainingAttempts =
        typeof payload?.remainingAttempts === 'number'
          ? payload.remainingAttempts
          : undefined;
      throw new AdminAuthError(
        errorMsg,
        response.status,
        retryAfterSeconds,
        remainingAttempts
      );
    }

    return payload as unknown as T;
  } catch (err) {
    if (err instanceof AdminAuthError) {
      throw err;
    }
    throw new AdminAuthError(AUTH_CONNECTION_ERROR_MESSAGE, 0);
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function getAdminAuthStatus(
  token?: string | null
): Promise<AdminAuthStatus> {
  return requestAuthJson<AdminAuthStatus>('/api/admin/auth/status', {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

export async function loginAdmin(
  email: string,
  password: string,
  deviceInfo = getClientDeviceInfo()
): Promise<AdminLoginResult> {
  return requestAuthJson<AdminLoginResult>('/api/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, deviceInfo }),
  });
}

export async function verifyTwoFactorLogin(
  challengeId: string,
  code: string,
  deviceInfo = getClientDeviceInfo()
): Promise<AdminTwoFactorVerifyResult> {
  return requestAuthJson<AdminTwoFactorVerifyResult>(
    '/api/admin/auth/verify-two-factor',
    {
      method: 'POST',
      body: JSON.stringify({ challengeId, code, deviceInfo }),
    }
  );
}

export async function verifyAdminSession(
  token: string
): Promise<AdminVerifyResult> {
  return requestAuthJson<AdminVerifyResult>('/api/admin/auth/verify', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function toggleAdminTwoFactor(
  token: string,
  enabled: boolean
): Promise<AdminTwoFactorToggleResult> {
  return requestAuthJson<AdminTwoFactorToggleResult>(
    '/api/admin/auth/two-factor',
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ enabled }),
    }
  );
}

export async function requestAdminPasswordReset(
  email: string,
  deviceInfo = getClientDeviceInfo()
): Promise<AdminForgotPasswordResult> {
  return requestAuthJson<AdminForgotPasswordResult>(
    '/api/admin/auth/forgot-password',
    {
      method: 'POST',
      body: JSON.stringify({ email, deviceInfo }),
    }
  );
}

export async function confirmAdminPasswordReset(
  email: string,
  code: string,
  newPassword: string,
  deviceInfo = getClientDeviceInfo()
): Promise<AdminResetPasswordResult> {
  return requestAuthJson<AdminResetPasswordResult>(
    '/api/admin/auth/reset-password',
    {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword, deviceInfo }),
    }
  );
}

export async function changeAdminPassword(
  token: string,
  currentPassword: string,
  newPassword: string
): Promise<AdminChangePasswordResult> {
  return requestAuthJson<AdminChangePasswordResult>(
    '/api/admin/auth/change-password',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword, newPassword }),
    }
  );
}

export async function logoutAdmin(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await requestAuthJson<{ ok: boolean }>('/api/admin/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Ignore network errors when revoking session on logout
  }
}
