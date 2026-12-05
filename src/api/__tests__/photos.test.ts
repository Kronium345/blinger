import { absolutePhotoUrls, createHttpApi } from '../http/http-api';
import { DEMO_ME } from '../mock/fixtures';
import { createMockApi } from '../mock/mock-api';
import { createProfileStore } from '../mock/profile-store';
import { ApiError, PHOTO_LIMIT, type PhotoFile } from '../types';

// FICTIONAL member; files are made-up local URIs (nothing is read).
const file = (n: number): PhotoFile => ({ uri: `file:///cache/photo-${n}.jpg`, name: `photo-${n}.jpg`, type: 'image/jpeg' });
const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'ok';
  } catch (error) {
    return error instanceof ApiError ? `${error.status} ${error.code}` : String(error);
  }
};

describe('mock photos', () => {
  const setup = (withProfile = true) =>
    createMockApi({
      latencyMs: 0,
      getAccessToken: () => 'mock.demo-me.1',
      profileStore: createProfileStore(withProfile ? [{ ...DEMO_ME, id: 'demo-me' }] : []),
    });

  it('uploads up to 6, reorders and removes, relabelling alt text', async () => {
    const api = setup();
    for (let i = 0; i < PHOTO_LIMIT; i++) await api.me.photos.upload(file(i));
    expect(await code(api.me.photos.upload(file(9)))).toBe('409 PHOTO_LIMIT');
    const photos = await api.me.photos.list();
    expect(photos[0]).toMatchObject({ url: file(0).uri, alt: `Photo 1 of ${DEMO_ME.displayName}`, status: 'visible', faceCheck: 'solo' });

    const ids = photos.map((p) => p.id).reverse();
    expect((await api.me.photos.reorder(ids)).map((p) => p.id)).toEqual(ids);
    expect(await code(api.me.photos.reorder(ids.slice(1)))).toBe('400 VALIDATION_ERROR');

    await api.me.photos.remove(ids[0]!);
    const after = await api.me.photos.list();
    expect(after).toHaveLength(PHOTO_LIMIT - 1);
    expect(after[0]!.alt).toBe(`Photo 1 of ${DEMO_ME.displayName}`);
    expect(await code(api.me.photos.remove(ids[0]!))).toBe('404 NOT_FOUND');
  });

  it('needs a finished profile', async () => {
    expect(await code(setup(false).me.photos.upload(file(1)))).toBe('409 PROFILE_REQUIRED');
  });
});

describe('HTTP photos', () => {
  it('makes signed photo paths absolute anywhere in a payload, leaving other URLs alone', () => {
    const data = {
      items: [{ profile: { photos: [{ url: '/api/v1/photos/p1/full?exp=1&v=u&sig=s', thumbUrl: '/api/v1/photos/p1/thumb?x' }] } }],
      url: 'https://example.com/terms',
    };
    expect(absolutePhotoUrls(data, 'http://localhost:5000')).toEqual({
      items: [
        {
          profile: {
            photos: [
              {
                url: 'http://localhost:5000/api/v1/photos/p1/full?exp=1&v=u&sig=s',
                thumbUrl: 'http://localhost:5000/api/v1/photos/p1/thumb?x',
              },
            ],
          },
        },
      ],
      url: 'https://example.com/terms',
    });
  });

  it('uploads one multipart photo with an Idempotency-Key and no JSON content type', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchImpl = jest.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(
        JSON.stringify({
          data: {
            id: 'p1',
            url: '/api/v1/photos/p1/full?s',
            thumbUrl: '/api/v1/photos/p1/thumb?s',
            alt: 'Photo 1',
            status: 'visible',
            faceCheck: 'solo',
            width: 1,
            height: 1,
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }) as unknown as typeof fetch;
    const api = createHttpApi({
      baseUrl: 'http://localhost:5000/',
      fetchImpl,
      session: { accessToken: () => 'access-1', refreshToken: () => 'refresh-1', emit: () => undefined },
    });
    const photo = await api.me.photos.upload(file(1));
    expect(photo.url).toBe('http://localhost:5000/api/v1/photos/p1/full?s');
    const { url, init } = calls[0]!;
    expect(url).toBe('http://localhost:5000/api/v1/profiles/me/photos');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    const headers = init.headers as Record<string, string>;
    expect(headers['Content-Type']).toBeUndefined();
    expect(headers['Idempotency-Key']).toMatch(/.{8,}/);
    expect(headers.Authorization).toBe('Bearer access-1');
  });
});
