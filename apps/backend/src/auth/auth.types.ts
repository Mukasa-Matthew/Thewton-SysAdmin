export interface AccessTokenPayload {
  sub: string;
  orgId: string;
  username: string;
  isSuperAdmin: boolean;
  permissions: string[];
}

export interface AuthenticatedUser extends AccessTokenPayload {
  userId: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}
