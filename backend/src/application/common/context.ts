import { RoleName } from '../../domain/enums';

/**
 * Who is making the request. Built by the authenticate middleware from the JWT
 * and passed into every service, so services never touch Express objects.
 */
export interface Ctx {
  userId: number;
  companyId: number;
  role: RoleName;
  name: string;
  /** For users with the Driver role: their driver profile id (used to show only their own trips). */
  driverId?: number | null;
  ip?: string;
}
