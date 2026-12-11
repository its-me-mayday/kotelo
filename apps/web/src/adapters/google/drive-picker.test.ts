import { describe, expect, it, vi } from 'vitest';
import {
  downloadPicked,
  loadScript,
  openPicker,
  requestToken,
  type GoogleGlobals,
} from './drive-picker';

const config = { clientId: '123-abc.apps.googleusercontent.com', apiKey: 'key', appId: '123' };

const fakeDocument = () => {
  const appended: { src: string; onload: () => void; onerror: () => void }[] = [];
  const existing = new Set<string>();
  const doc = {
    querySelector: (selector: string) => (existing.has(selector) ? {} : null),
    createElement: () => ({
      src: '',
      async: false,
      onload: () => undefined,
      onerror: () => undefined,
    }),
    head: { append: (script: (typeof appended)[number]) => appended.push(script) },
  };
  return { doc: doc as unknown as Document, appended, existing };
};

describe('loadScript', () => {
  it('adds a script once and waits for it', async () => {
    const { doc, appended, existing } = fakeDocument();
    const loading = loadScript('https://apis.google.com/js/api.js', doc);
    appended[0]?.onload();
    await loading;
    expect(appended[0]?.src).toBe('https://apis.google.com/js/api.js');

    existing.add('script[src="https://apis.google.com/js/api.js"]');
    await loadScript('https://apis.google.com/js/api.js', doc);
    expect(appended).toHaveLength(1);
  });

  it('fails when the script cannot load', async () => {
    const { doc, appended } = fakeDocument();
    const loading = loadScript('https://accounts.google.com/gsi/client', doc);
    appended[0]?.onerror();
    await expect(loading).rejects.toThrow('could not load');
  });
});

const identity = (answer: (callbacks: { ok: (r: object) => void; closed: () => void }) => void) => {
  const init = vi.fn(
    (options: { callback: (r: object) => void; error_callback?: (e: unknown) => void }) => ({
      requestAccessToken: () => {
        answer({
          ok: options.callback,
          closed: () => options.error_callback?.(new Error('closed')),
        });
      },
    }),
  );
  return {
    init,
    globals: { google: { accounts: { oauth2: { initTokenClient: init } } } } as GoogleGlobals,
  };
};

describe('requestToken', () => {
  it('asks only for the files the user picks', async () => {
    const { init, globals } = identity(({ ok }) => {
      ok({ access_token: 'tok' });
    });
    expect(await requestToken(config, globals)).toBe('tok');
    expect(init.mock.calls[0]?.[0]).toMatchObject({
      client_id: config.clientId,
      scope: 'https://www.googleapis.com/auth/drive.file',
    });
  });

  it('fails when access is denied or the window is closed', async () => {
    await expect(
      requestToken(
        config,
        identity(({ ok }) => {
          ok({ error: 'access_denied' });
        }).globals,
      ),
    ).rejects.toThrow('access_denied');
    await expect(
      requestToken(
        config,
        identity(({ ok }) => {
          ok({});
        }).globals,
      ),
    ).rejects.toThrow('no token');
    await expect(
      requestToken(
        config,
        identity(({ closed }) => {
          closed();
        }).globals,
      ),
    ).rejects.toThrow('sign-in closed');
    await expect(requestToken(config, {})).rejects.toThrow('missing');
  });
});

const pickerGlobals = (action: string, docs?: object[]) => {
  const calls: string[] = [];
  class Builder {
    callback: (data: object) => void = () => undefined;
    addView() {
      calls.push('view');
      return this;
    }
    enableFeature(feature: string) {
      calls.push(feature);
      return this;
    }
    setOAuthToken(token: string) {
      calls.push(`token:${token}`);
      return this;
    }
    setDeveloperKey(key: string) {
      calls.push(`key:${key}`);
      return this;
    }
    setAppId(id: string) {
      calls.push(`app:${id}`);
      return this;
    }
    setLocale(locale: string) {
      calls.push(`locale:${locale}`);
      return this;
    }
    setCallback(callback: (data: object) => void) {
      this.callback = callback;
      return this;
    }
    build() {
      return {
        setVisible: () => {
          this.callback({ action: 'loaded' });
          this.callback({ action, docs });
        },
      };
    }
  }
  class View {
    setMimeTypes() {
      return this;
    }
    setIncludeFolders() {
      return this;
    }
  }
  const globals = {
    gapi: {
      load: (_name: string, ready: () => void) => {
        ready();
      },
    },
    google: {
      picker: {
        PickerBuilder: Builder,
        DocsView: View,
        Feature: { MULTISELECT_ENABLED: 'multi' },
        Action: { PICKED: 'picked', CANCEL: 'cancel' },
      },
    },
  } as unknown as GoogleGlobals;
  return { globals, calls };
};

describe('openPicker', () => {
  it('returns the picked files', async () => {
    const { globals, calls } = pickerGlobals('picked', [
      { id: 'f1', name: 'a.pdf', mimeType: 'application/pdf', url: 'x' },
    ]);
    expect(await openPicker(config, 'tok', 'it', globals)).toEqual([
      { id: 'f1', name: 'a.pdf', mimeType: 'application/pdf' },
    ]);
    expect(calls).toEqual(['view', 'multi', 'token:tok', 'key:key', 'app:123', 'locale:it']);
  });

  it('returns nothing when cancelled or picked empty', async () => {
    expect(await openPicker(config, 'tok', 'it', pickerGlobals('cancel').globals)).toEqual([]);
    expect(await openPicker(config, 'tok', 'it', pickerGlobals('picked').globals)).toEqual([]);
  });

  it('fails without the google scripts', async () => {
    await expect(openPicker(config, 'tok', 'it', {})).rejects.toThrow('loader missing');
    await expect(
      openPicker(config, 'tok', 'it', {
        gapi: {
          load: (_n, ready) => {
            ready();
          },
        },
      }),
    ).rejects.toThrow('picker missing');
  });
});

describe('downloadPicked', () => {
  it('downloads with the token and names the file', async () => {
    const fetcher = vi.fn(() => Promise.resolve(new Response('%PDF')));
    const file = await downloadPicked(
      { id: 'd1', name: 'Contratto', mimeType: 'application/vnd.google-apps.document' },
      'tok',
      fetcher,
    );
    expect(file).toMatchObject({ name: 'Contratto.pdf', type: 'application/pdf', size: 4 });
    expect(fetcher.mock.calls[0]).toEqual([
      'https://www.googleapis.com/drive/v3/files/d1/export?mimeType=application%2Fpdf',
      { headers: { Authorization: 'Bearer tok' } },
    ]);
  });

  it('fails when drive refuses', async () => {
    const fetcher = () => Promise.resolve(new Response('no', { status: 403 }));
    await expect(
      downloadPicked({ id: 'x', name: 'x.pdf', mimeType: 'application/pdf' }, 'tok', fetcher),
    ).rejects.toThrow('drive answered 403');
  });
});
