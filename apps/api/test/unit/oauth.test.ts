import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildGithubAuthUrl, fetchGithubProfile } from '../../src/auth/oauth';
import { resetEnvCache } from '../../src/config/env';

beforeEach(() => {
  process.env.GITHUB_CLIENT_ID = 'client-id';
  process.env.GITHUB_CLIENT_SECRET = 'client-secret';
  process.env.OAUTH_REDIRECT_URI = 'http://localhost:4000/cb';
  resetEnvCache();
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetEnvCache();
});

function jsonResponse(payload: unknown, ok = true) {
  return { ok, json: async () => payload };
}

describe('github oauth', () => {
  it('builds an authorization url with state', () => {
    const url = buildGithubAuthUrl('state-abc');
    expect(url).toContain('client_id=client-id');
    expect(url).toContain('state=state-abc');
    expect(url).toContain('scope=read%3Auser');
  });

  it('exchanges a code and reads the profile email', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok' }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 42, login: 'ghuser', name: 'GH User', email: null })
      )
      .mockResolvedValueOnce(
        jsonResponse([{ email: 'user@x.com', primary: true, verified: true }])
      );
    vi.stubGlobal('fetch', fetchMock);

    const profile = await fetchGithubProfile('the-code');
    expect(profile).toEqual({
      provider: 'github',
      subject: '42',
      email: 'user@x.com',
      name: 'GH User',
    });
  });

  it('uses the top-level email when present', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok' }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 7, login: 'x', name: null, email: 'Direct@X.com' })
      );
    vi.stubGlobal('fetch', fetchMock);

    const profile = await fetchGithubProfile('code');
    expect(profile.email).toBe('direct@x.com');
    expect(profile.name).toBe('x');
  });

  it('throws when the token exchange fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, false)));
    await expect(fetchGithubProfile('c')).rejects.toThrow();
  });

  it('throws when no access token is returned', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ error: 'bad_verification' }))
    );
    await expect(fetchGithubProfile('c')).rejects.toThrow();
  });

  it('throws when no email can be resolved', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok' }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 1, login: 'x', name: 'X', email: null })
      )
      .mockResolvedValueOnce(jsonResponse([], false));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchGithubProfile('c')).rejects.toThrow(/email/);
  });

  it('throws when the profile request fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok' }))
      .mockResolvedValueOnce(jsonResponse({}, false));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchGithubProfile('c')).rejects.toThrow(/GitHub profile/);
  });

  it('falls back to the first verified email', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok' }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 2, login: 'y', name: null, email: null })
      )
      .mockResolvedValueOnce(
        jsonResponse([
          { email: 'unverified@x.com', primary: true, verified: false },
          { email: 'verified@x.com', primary: false, verified: true },
        ])
      );
    vi.stubGlobal('fetch', fetchMock);
    const profile = await fetchGithubProfile('c');
    expect(profile.email).toBe('verified@x.com');
  });
});
