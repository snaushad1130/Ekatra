import { apiBaseUrl, googleClientId, googleScriptUrl } from '../config';

export type AccountNotifications = {
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
  tiers: boolean;
  visits: boolean;
  marketing: boolean;
};

export type Account = {
  id: number;
  email: string;
  name: string;
  role: string;
  phone: string;
  company: string;
  hasPassword: boolean;
  passwordChangedAt: string | null;
  city: string;
  cities: string[];
  prefs: string[];
  budgetMin: number | null;
  budgetMax: number | null;
  notifications: AccountNotifications;
  photo: boolean;
  expiresInSeconds: number;
};

export class ApiError extends Error {
  code: string;
  requestId?: string;

  constructor(code: string, message: string, requestId?: string) {
    super(message);
    this.code = code;
    this.requestId = requestId;
  }
}

type AccountResponse = {
  id: number;
  email: string;
  name: string;
  role: string;
  phone?: string;
  company?: string;
  has_password?: boolean;
  password_changed_at?: string | null;
  city?: string;
  cities?: string[];
  prefs?: string[];
  budget_min?: number | null;
  budget_max?: number | null;
  notifications: AccountNotifications;
  photo?: boolean;
  expires_in_seconds?: number;
};

type GoogleCredential = { credential: string };

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: GoogleCredential) => void;
          }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

const mapAccount = (raw: AccountResponse): Account => ({
  id: raw.id,
  email: raw.email,
  name: raw.name,
  role: raw.role,
  phone: raw.phone || '',
  company: raw.company || '',
  hasPassword: !!raw.has_password,
  passwordChangedAt: raw.password_changed_at || null,
  city: raw.city || '',
  cities: raw.cities || [],
  prefs: raw.prefs || [],
  budgetMin: raw.budget_min ?? null,
  budgetMax: raw.budget_max ?? null,
  notifications: raw.notifications,
  photo: !!raw.photo,
  expiresInSeconds: Math.max(0, Number(raw.expires_in_seconds) || 0),
});

export const toSession = (account: Account) => ({
  fromApi: true,
  id: account.id,
  email: account.email,
  name: account.name,
  role: account.role,
  refId: `api-${account.id}`,
  phone: account.phone,
  company: account.company,
  city: account.city,
  cities: account.cities,
  prefs: account.prefs,
  budget: [account.budgetMin, account.budgetMax],
  hasPassword: account.hasPassword,
  passwordChangedAt: account.passwordChangedAt,
  notifications: account.notifications,
  photo: account.photo,
  expiresInSeconds: account.expiresInSeconds,
  expiresAt: Date.now() + account.expiresInSeconds * 1000,
});

async function send(path: string, options: RequestInit = {}, allowAnonymous = false): Promise<Account | null> {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new ApiError('unavailable', 'The account service is not running.');
  }
  if (allowAnonymous && response.status === 401) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Something went wrong.',
      body && body.request_id,
    );
  }
  return mapAccount(body);
}

export const getAccount = () => send('/account', { method: 'GET' }, true);

const sendAccount = async (path: string, options: RequestInit) => {
  const account = await send(path, options);
  if (!account) throw new ApiError('unauthenticated', 'Sign in to continue.');
  return account;
};

export const loginAccount = (email: string, password: string) =>
  sendAccount('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });

export const verifyMobileOtp = (body: {
  purpose: 'register' | 'login' | 'change_phone';
  phone: string;
  code: string;
  role?: string;
  name?: string;
  email?: string;
  password?: string;
  company?: string;
}) => sendAccount('/auth/otp', { method: 'POST', body: JSON.stringify(body) });

export const registerAccount = (form: {
  role: string;
  name: string;
  email: string;
  password: string;
  phone: string;
  company?: string;
}) => sendAccount('/auth/register', { method: 'POST', body: JSON.stringify(form) });

export const signInWithGoogle = (credential: string, role: string) =>
  sendAccount('/auth/google', { method: 'POST', body: JSON.stringify({ credential, role }) });

export const updateAccount = (patch: Record<string, unknown>) =>
  sendAccount('/account', { method: 'PATCH', body: JSON.stringify(patch) });

export const uploadPhoto = (file: File) => {
  const body = new FormData();
  body.append('file', file);
  return sendAccount('/account/photo', { method: 'POST', body });
};

export const changePassword = (currentPassword: string, newPassword: string) =>
  sendAccount('/account/password', {
    method: 'POST',
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });

const postAuth = async (path: string, body: Record<string, string>) => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError('unavailable', 'The account service is not running.');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = payload && payload.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Something went wrong.',
      payload && payload.request_id,
    );
  }
  return (payload && payload.message) || '';
};

export const requestPasswordReset = (email: string) => postAuth('/auth/forgot', { email });

export const resetAccountPassword = (token: string, password: string) =>
  postAuth('/auth/reset', { token, password });

export const logoutAccount = async () => {
  if (!apiBaseUrl) return;
  await fetch(`${apiBaseUrl}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  }).catch(() => undefined);
};

let googleScript: Promise<void> | null = null;

export const loadGoogleScript = () => {
  if (!googleClientId || !googleScriptUrl) {
    return Promise.reject(new ApiError('google_not_configured', 'Google sign-in is not configured yet.'));
  }
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!googleScript) {
    googleScript = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = googleScriptUrl;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        googleScript = null;
        reject(new ApiError('google_unavailable', 'Google sign-in could not be loaded.'));
      };
      document.head.appendChild(script);
    });
  }
  return googleScript;
};
