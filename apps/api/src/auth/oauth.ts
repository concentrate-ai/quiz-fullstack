import { env } from '../config/env';
import { BadRequestError } from '../errors';

export interface OAuthProfile {
  provider: string;
  subject: string;
  email: string;
  name: string;
}

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_USER_URL = 'https://api.github.com/user';
const GITHUB_EMAILS_URL = 'https://api.github.com/user/emails';

// Builds the GitHub consent URL the browser is redirected to.
export function buildGithubAuthUrl(state: string): string {
  const e = env();
  const params = new URLSearchParams({
    client_id: e.GITHUB_CLIENT_ID,
    redirect_uri: e.OAUTH_REDIRECT_URI,
    scope: 'read:user user:email',
    state,
    allow_signup: 'false',
  });
  return `${GITHUB_AUTHORIZE_URL}?${params.toString()}`;
}

interface GithubTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GithubUser {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
}

interface GithubEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}

// Exchanges an authorization code for the user's GitHub profile.
export async function fetchGithubProfile(code: string): Promise<OAuthProfile> {
  const e = env();

  const tokenRes = await fetch(GITHUB_TOKEN_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      client_id: e.GITHUB_CLIENT_ID,
      client_secret: e.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: e.OAUTH_REDIRECT_URI,
    }),
  });

  if (!tokenRes.ok) {
    throw new BadRequestError(
      'Failed to exchange the OAuth authorization code'
    );
  }
  const token = (await tokenRes.json()) as GithubTokenResponse;
  if (!token.access_token) {
    throw new BadRequestError(
      token.error_description ?? 'OAuth provider returned no access token'
    );
  }

  const headers = {
    authorization: `Bearer ${token.access_token}`,
    accept: 'application/vnd.github+json',
    'user-agent': 'concentrate-school-portal',
  };

  const userRes = await fetch(GITHUB_USER_URL, { headers });
  if (!userRes.ok) {
    throw new BadRequestError('Failed to load the GitHub profile');
  }
  const profile = (await userRes.json()) as GithubUser;

  const email = profile.email ?? (await fetchPrimaryEmail(headers));
  if (!email) {
    throw new BadRequestError('GitHub account has no accessible email address');
  }

  return {
    provider: 'github',
    subject: String(profile.id),
    email: email.toLowerCase(),
    name: profile.name ?? profile.login,
  };
}

async function fetchPrimaryEmail(
  headers: Record<string, string>
): Promise<string | null> {
  const res = await fetch(GITHUB_EMAILS_URL, { headers });
  if (!res.ok) return null;
  const emails = (await res.json()) as GithubEmail[];
  const chosen =
    emails.find((entry) => entry.primary && entry.verified) ??
    emails.find((entry) => entry.verified) ??
    emails[0];
  return chosen?.email ?? null;
}
