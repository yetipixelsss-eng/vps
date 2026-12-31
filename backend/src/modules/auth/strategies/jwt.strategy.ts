import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { AuthenticatedUser } from "../../../common/decorators/current-user.decorator";
import { RoleCode } from "../../../common/constants/roles.enum";
import { DatabaseService } from "../../../core/database/database.service";

export interface JwtPayload {
  sub: string;
  email: string;
  role: RoleCode;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly db: DatabaseService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>("JWT_ACCESS_SECRET"),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const result = await this.db.query<{
      id: string;
      email: string;
      full_name: string;
      company_id: string | null;
      supplier_id: string | null;
      supplier_status: string | null;
      is_active: boolean;
      is_approved: boolean;
      role_code: RoleCode;
    }>(
      `SELECT u.id, u.email, u.full_name, u.company_id, u.supplier_id,
              s.status AS supplier_status, u.is_active, u.is_approved, r.code AS role_code
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN suppliers s ON s.id = u.supplier_id
       WHERE u.id = $1
       LIMIT 1`,
      [payload.sub],
    );

    const user = result.rows[0];
    if (!user || !user.is_active || !user.is_approved) {
      throw new UnauthorizedException("Account is inactive or not approved");
    }
    if (
      user.role_code === RoleCode.SUPPLIER &&
      (!user.supplier_id || user.supplier_status !== "Active")
    ) {
      throw new UnauthorizedException(
        "Supplier account is not linked to an active supplier record",
      );
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role_code,
      companyId: user.company_id,
    };
  }
}
