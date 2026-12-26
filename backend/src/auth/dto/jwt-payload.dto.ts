import { UserRole } from '../../common/constants';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  jti?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}
