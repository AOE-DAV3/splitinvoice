/** Logo upload limits. The logo is stored as a base64 data URL, so it is kept small. */
export const MAX_LOGO_BYTES = 150 * 1024;
export const LOGO_TYPES = ['image/png', 'image/jpeg'];

export type LogoCheck = { ok: true } | { ok: false; message: string };

export function checkLogoFile(type: string, size: number): LogoCheck {
  if (!LOGO_TYPES.includes(type)) return { ok: false, message: 'Logo must be a PNG or JPEG image.' };
  if (size > MAX_LOGO_BYTES) return { ok: false, message: `Logo is too large. Maximum size is ${MAX_LOGO_BYTES / 1024} KB.` };
  return { ok: true };
}

export function readLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });
}
