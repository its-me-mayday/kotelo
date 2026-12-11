import {
  driveDownload,
  driveScope,
  pickerMimeTypes,
  type DriveConfig,
  type PickedFile,
} from '../../features/importing/drive';

interface TokenResponse {
  readonly access_token?: string;
  readonly error?: string;
}

interface TokenClient {
  requestAccessToken: (options: { prompt: string }) => void;
}

interface PickerData {
  readonly action: string;
  readonly docs?: readonly {
    readonly id: string;
    readonly name: string;
    readonly mimeType: string;
  }[];
}

interface PickerView {
  setMimeTypes: (types: string) => PickerView;
  setIncludeFolders: (include: boolean) => PickerView;
}

interface PickerBuilder {
  addView: (view: PickerView) => PickerBuilder;
  enableFeature: (feature: string) => PickerBuilder;
  setOAuthToken: (token: string) => PickerBuilder;
  setDeveloperKey: (key: string) => PickerBuilder;
  setAppId: (id: string) => PickerBuilder;
  setLocale: (locale: string) => PickerBuilder;
  setCallback: (callback: (data: PickerData) => void) => PickerBuilder;
  build: () => { setVisible: (visible: boolean) => void };
}

export interface GoogleGlobals {
  readonly google?: {
    readonly accounts?: {
      readonly oauth2: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (response: TokenResponse) => void;
          error_callback?: (error: unknown) => void;
        }) => TokenClient;
      };
    };
    readonly picker?: {
      readonly PickerBuilder: new () => PickerBuilder;
      readonly DocsView: new () => PickerView;
      readonly Feature: { readonly MULTISELECT_ENABLED: string };
      readonly Action: { readonly PICKED: string; readonly CANCEL: string };
    };
  };
  readonly gapi?: { load: (name: string, callback: () => void) => void };
}

export const googleScripts = [
  'https://accounts.google.com/gsi/client',
  'https://apis.google.com/js/api.js',
] as const;

export const loadScript = (src: string, doc: Document): Promise<void> =>
  new Promise((resolve, reject) => {
    if (doc.querySelector(`script[src="${src}"]`) !== null) {
      resolve();
      return;
    }
    const script = doc.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      resolve();
    };
    script.onerror = () => {
      reject(new Error(`could not load ${src}`));
    };
    doc.head.append(script);
  });

export const requestToken = (config: DriveConfig, globals: GoogleGlobals): Promise<string> =>
  new Promise((resolve, reject) => {
    const oauth = globals.google?.accounts?.oauth2;
    if (oauth === undefined) {
      reject(new Error('google identity services missing'));
      return;
    }
    const client = oauth.initTokenClient({
      client_id: config.clientId,
      scope: driveScope,
      callback: (response) => {
        if (response.access_token === undefined || response.error !== undefined) {
          reject(new Error(response.error ?? 'no token'));
          return;
        }
        resolve(response.access_token);
      },
      error_callback: () => {
        reject(new Error('sign-in closed'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });

export const openPicker = (
  config: DriveConfig,
  token: string,
  locale: string,
  globals: GoogleGlobals,
): Promise<readonly PickedFile[]> =>
  new Promise((resolve, reject) => {
    const gapi = globals.gapi;
    if (gapi === undefined) {
      reject(new Error('google api loader missing'));
      return;
    }
    gapi.load('picker', () => {
      const picker = globals.google?.picker;
      if (picker === undefined) {
        reject(new Error('google picker missing'));
        return;
      }
      new picker.PickerBuilder()
        .addView(new picker.DocsView().setMimeTypes(pickerMimeTypes).setIncludeFolders(true))
        .enableFeature(picker.Feature.MULTISELECT_ENABLED)
        .setOAuthToken(token)
        .setDeveloperKey(config.apiKey)
        .setAppId(config.appId)
        .setLocale(locale)
        .setCallback((data) => {
          if (data.action === picker.Action.PICKED) {
            resolve(
              (data.docs ?? []).map((doc) => ({
                id: doc.id,
                name: doc.name,
                mimeType: doc.mimeType,
              })),
            );
          } else if (data.action === picker.Action.CANCEL) {
            resolve([]);
          }
        })
        .build()
        .setVisible(true);
    });
  });

export const downloadPicked = async (
  file: PickedFile,
  token: string,
  fetcher: typeof fetch,
): Promise<File> => {
  const download = driveDownload(file);
  const response = await fetcher(download.url, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) {
    throw new Error(`drive answered ${String(response.status)}`);
  }
  return new File([await response.blob()], download.name, { type: download.type });
};
