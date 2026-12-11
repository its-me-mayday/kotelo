export const driveScope = 'https://www.googleapis.com/auth/drive.file';

export interface DriveConfig {
  readonly clientId: string;
  readonly apiKey: string;
  readonly appId: string;
}

export const driveConfig = (
  env: Readonly<Record<string, string | undefined>>,
): DriveConfig | null => {
  const clientId = env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? '';
  const apiKey = env.NEXT_PUBLIC_GOOGLE_API_KEY?.trim() ?? '';
  const appId = clientId.split('-')[0] ?? '';
  return clientId === '' || apiKey === '' || !/^\d+$/.test(appId)
    ? null
    : { clientId, apiKey, appId };
};

export interface PickedFile {
  readonly id: string;
  readonly name: string;
  readonly mimeType: string;
}

export interface DriveDownload {
  readonly url: string;
  readonly name: string;
  readonly type: string;
}

const googleTypes: Readonly<Record<string, string>> = {
  'application/vnd.google-apps.document': 'application/pdf',
  'application/vnd.google-apps.spreadsheet': 'application/pdf',
  'application/vnd.google-apps.presentation': 'application/pdf',
  'application/vnd.google-apps.drawing': 'image/png',
};

const extensions: Readonly<Record<string, string>> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
};

export const pickerMimeTypes = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  ...Object.keys(googleTypes),
].join(',');

export const driveDownload = (file: PickedFile): DriveDownload => {
  const base = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}`;
  const exported = googleTypes[file.mimeType];
  if (exported === undefined) {
    return { url: `${base}?alt=media`, name: file.name, type: file.mimeType };
  }
  return {
    url: `${base}/export?mimeType=${encodeURIComponent(exported)}`,
    name: `${file.name}.${extensions[exported] ?? 'pdf'}`,
    type: exported,
  };
};
