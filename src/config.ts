const readEnv = (name: keyof ImportMetaEnv): string => {
  const value = import.meta.env[name];
  return typeof value === 'string' ? value.trim() : '';
};

export const apiBaseUrl = readEnv('VITE_API_BASE_URL');
export const googleClientId = readEnv('VITE_GOOGLE_CLIENT_ID');
export const googleScriptUrl = readEnv('VITE_GOOGLE_SCRIPT_URL');
