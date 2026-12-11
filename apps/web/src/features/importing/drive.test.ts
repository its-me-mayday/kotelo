import { describe, expect, it } from 'vitest';
import { driveConfig, driveDownload, pickerMimeTypes } from './drive';

describe('driveConfig', () => {
  it('reads the client id, the api key and the project number', () => {
    expect(
      driveConfig({
        NEXT_PUBLIC_GOOGLE_CLIENT_ID: '123456-abc.apps.googleusercontent.com',
        NEXT_PUBLIC_GOOGLE_API_KEY: ' key ',
      }),
    ).toEqual({
      clientId: '123456-abc.apps.googleusercontent.com',
      apiKey: 'key',
      appId: '123456',
    });
  });

  it('turns drive off when something is missing or malformed', () => {
    expect(driveConfig({})).toBeNull();
    expect(
      driveConfig({ NEXT_PUBLIC_GOOGLE_CLIENT_ID: '1-a', NEXT_PUBLIC_GOOGLE_API_KEY: '' }),
    ).toBeNull();
    expect(
      driveConfig({ NEXT_PUBLIC_GOOGLE_CLIENT_ID: 'abc', NEXT_PUBLIC_GOOGLE_API_KEY: 'key' }),
    ).toBeNull();
  });
});

describe('driveDownload', () => {
  it('downloads stored files as they are', () => {
    expect(driveDownload({ id: 'f/1', name: 'bolletta.pdf', mimeType: 'application/pdf' })).toEqual(
      {
        url: 'https://www.googleapis.com/drive/v3/files/f%2F1?alt=media',
        name: 'bolletta.pdf',
        type: 'application/pdf',
      },
    );
  });

  it('exports google documents as pdf and drawings as png', () => {
    expect(
      driveDownload({
        id: 'd1',
        name: 'Contratto',
        mimeType: 'application/vnd.google-apps.document',
      }),
    ).toEqual({
      url: 'https://www.googleapis.com/drive/v3/files/d1/export?mimeType=application%2Fpdf',
      name: 'Contratto.pdf',
      type: 'application/pdf',
    });
    expect(
      driveDownload({
        id: 'd2',
        name: 'Piantina',
        mimeType: 'application/vnd.google-apps.drawing',
      }),
    ).toMatchObject({ name: 'Piantina.png', type: 'image/png' });
  });

  it('offers only formats kotelo can keep', () => {
    expect(pickerMimeTypes).toContain('application/pdf');
    expect(pickerMimeTypes).toContain('application/vnd.google-apps.document');
    expect(pickerMimeTypes).not.toContain('video');
  });
});
