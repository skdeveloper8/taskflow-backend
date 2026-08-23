import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import getConfig, { AppConfig } from '../../config/app.config';
import { tenantDbService } from '../../config/tenantDatabase.service';
import { User } from '../../database/entities/User';
import { Organization } from '../../database/entities/Organization';
import { OrgMember } from '../../database/entities/OrgMember';
import { RefreshToken } from '../../database/entities/RefreshToken';
import { OrgRole } from '../../database/enums/OrgRole';
import {
  generateAccessToken,
  generateRawRefreshToken,
  hashToken,
} from '../../utils/jwt';
import {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from '../../utils/errors';
import { RegisterInput, LoginInput } from './dto/auth.dto';

export class AuthService {
  private config: AppConfig;

  constructor() {
    this.config = getConfig();
  }

  /**
   * Helper to get repositories from the primary Company / Default Database.
   */
  private async getCompanyDb() {
    return await tenantDbService.getDefaultDB();
  }

  /**
   * Registers a new user and organization in the Company Database.
   */
  async register(input: RegisterInput) {
    const defaultDb = await this.getCompanyDb();
    const userRepo = defaultDb.getRepository(User);

    const existingUser = await userRepo.findOne({
      where: { email: input.email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, this.config.BCRYPT_SALT_ROUNDS);

    return await defaultDb.transaction(async (manager) => {
      // 1. Create User in Company DB
      const user = manager.create(User, {
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash,
      });
      await manager.save(user);

      // 2. Create Organization in Company DB
      const orgName = input.organizationName || `${input.name}'s Workspace`;
      const baseSlug =
        orgName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'workspace';
      const slug = `${baseSlug}-${uuidv4().substring(0, 6)}`;

      const organization = manager.create(Organization, {
        name: orgName,
        slug,
      });
      await manager.save(organization);

      // 3. Add User as Owner
      const membership = manager.create(OrgMember, {
        orgId: organization.id,
        userId: user.id,
        role: OrgRole.OWNER,
      });
      await manager.save(membership);

      // 4. Issue Access Token & DB Refresh Token
      const accessToken = generateAccessToken({ userId: user.id, email: user.email });
      const rawRefreshToken = generateRawRefreshToken();
      const tokenHash = hashToken(rawRefreshToken);
      const family = uuidv4();
      const expiresAt = new Date(Date.now() + this.config.REFRESH_TOKEN_TTL_MS);

      const refreshTokenRecord = manager.create(RefreshToken, {
        userId: user.id,
        tokenHash,
        family,
        isRevoked: false,
        expiresAt,
      });
      await manager.save(refreshTokenRecord);

      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
        organization: {
          id: organization.id,
          name: organization.name,
          slug: organization.slug,
          role: 'org_admin',
        },
        tokens: {
          accessToken,
          refreshToken: rawRefreshToken,
          tokenType: 'Bearer',
          expiresIn: this.config.ACCESS_DURATION_MIN,
        },
      };
    });
  }

  /**
   * Authenticates user against Company Database, issuing JWT + Refresh Token.
   */
  async login(input: LoginInput) {
    const defaultDb = await this.getCompanyDb();
    const userRepo = defaultDb.getRepository(User);
    const memberRepo = defaultDb.getRepository(OrgMember);
    const tokenRepo = defaultDb.getRepository(RefreshToken);

    const user = await userRepo.findOne({
      where: { email: input.email.toLowerCase() },
    });

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Fetch user's organizations from Company DB
    const memberships = await memberRepo.find({
      where: { userId: user.id },
      relations: ['organization'],
    });

    const organizations = memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      role: m.role === OrgRole.OWNER || m.role === OrgRole.ADMIN ? 'org_admin' : 'member',
    }));

    // Issue Token Pair
    const accessToken = generateAccessToken({ userId: user.id, email: user.email });
    const rawRefreshToken = generateRawRefreshToken();
    const tokenHash = hashToken(rawRefreshToken);
    const family = uuidv4();
    const expiresAt = new Date(Date.now() + this.config.REFRESH_TOKEN_TTL_MS);

    const refreshTokenRecord = tokenRepo.create({
      userId: user.id,
      tokenHash,
      family,
      isRevoked: false,
      expiresAt,
    });
    await tokenRepo.save(refreshTokenRecord);

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
      },
      organizations,
      tokens: {
        accessToken,
        refreshToken: rawRefreshToken,
        tokenType: 'Bearer',
        expiresIn: this.config.ACCESS_DURATION_MIN,
      },
    };
  }

  /**
   * Refreshes access token with token rotation and reuse detection.
   */
  async refreshToken(rawRefreshToken: string) {
    const defaultDb = await this.getCompanyDb();
    const tokenRepo = defaultDb.getRepository(RefreshToken);
    const tokenHash = hashToken(rawRefreshToken);

    const tokenRecord = await tokenRepo.findOne({
      where: { tokenHash },
      relations: ['user'],
    });

    if (!tokenRecord) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    // Breach / Token Reuse Detection: Invalidate family if revoked token is replayed
    if (tokenRecord.isRevoked) {
      await tokenRepo
        .createQueryBuilder()
        .update(RefreshToken)
        .set({ isRevoked: true })
        .where('family = :family', { family: tokenRecord.family })
        .execute();

      throw new UnauthorizedError('Security alert: Revoked refresh token reuse detected. All sessions terminated.');
    }

    // Check expiration
    if (new Date() > tokenRecord.expiresAt) {
      tokenRecord.isRevoked = true;
      await tokenRepo.save(tokenRecord);
      throw new UnauthorizedError('Refresh token expired. Please login again.');
    }

    const user = tokenRecord.user;
    if (!user) {
      throw new UnauthorizedError('User associated with token no longer exists');
    }

    // Rotate Token
    tokenRecord.isRevoked = true;
    await tokenRepo.save(tokenRecord);

    const newRawRefreshToken = generateRawRefreshToken();
    const newTokenHash = hashToken(newRawRefreshToken);
    const newExpiresAt = new Date(Date.now() + this.config.REFRESH_TOKEN_TTL_MS);

    const newRecord = tokenRepo.create({
      userId: user.id,
      tokenHash: newTokenHash,
      family: tokenRecord.family,
      isRevoked: false,
      expiresAt: newExpiresAt,
    });
    await tokenRepo.save(newRecord);

    const newAccessToken = generateAccessToken({ userId: user.id, email: user.email });

    return {
      tokens: {
        accessToken: newAccessToken,
        refreshToken: newRawRefreshToken,
        tokenType: 'Bearer',
        expiresIn: this.config.ACCESS_DURATION_MIN,
      },
    };
  }

  /**
   * Revokes a specific refresh token in the Company DB.
   */
  async logout(rawRefreshToken?: string) {
    if (!rawRefreshToken) return { success: true };

    const defaultDb = await this.getCompanyDb();
    const tokenRepo = defaultDb.getRepository(RefreshToken);
    const tokenHash = hashToken(rawRefreshToken);
    const tokenRecord = await tokenRepo.findOne({ where: { tokenHash } });

    if (tokenRecord) {
      tokenRecord.isRevoked = true;
      await tokenRepo.save(tokenRecord);
    }

    return { success: true, message: 'Logged out successfully' };
  }

  /**
   * Revokes all active refresh tokens for a user across all devices.
   */
  async logoutAll(userId: string) {
    const defaultDb = await this.getCompanyDb();
    const tokenRepo = defaultDb.getRepository(RefreshToken);

    await tokenRepo
      .createQueryBuilder()
      .update(RefreshToken)
      .set({ isRevoked: true })
      .where('user_id = :userId AND is_revoked = false', { userId })
      .execute();

    return { success: true, message: 'All active sessions revoked across all devices' };
  }

  /**
   * Retrieves profile from the Company DB.
   */
  async getProfile(userId: string) {
    const defaultDb = await this.getCompanyDb();
    const userRepo = defaultDb.getRepository(User);
    const memberRepo = defaultDb.getRepository(OrgMember);

    const user = await userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const memberships = await memberRepo.find({
      where: { userId },
      relations: ['organization'],
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      organizations: memberships.map((m) => ({
        id: m.organization.id,
        name: m.organization.name,
        slug: m.organization.slug,
        role: m.role === OrgRole.OWNER || m.role === OrgRole.ADMIN ? 'org_admin' : 'member',
      })),
    };
  }
}
