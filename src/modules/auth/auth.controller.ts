import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  logoutSchema,
} from './dto/auth.dto';
import getConfig from '../../config/app.config';
import { sendSuccess } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';

export class AuthController {
  private authService = new AuthService();
  private config = getConfig();

  register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const validatedData = registerSchema.parse(req.body);
    const result = await this.authService.register(validatedData);

    // Set HttpOnly refresh_token cookie
    res.cookie('refresh_token', result.tokens.refreshToken, {
      httpOnly: true,
      secure: this.config.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: this.config.REFRESH_TOKEN_TTL_MS,
    });

    sendSuccess({
      res,
      statusCode: 201,
      message: 'User registered successfully',
      data: result,
    });
  });

  login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const validatedData = loginSchema.parse(req.body);
    const result = await this.authService.login(validatedData);

    // Set HttpOnly refresh_token cookie
    res.cookie('refresh_token', result.tokens.refreshToken, {
      httpOnly: true,
      secure: this.config.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: this.config.REFRESH_TOKEN_TTL_MS,
    });

    sendSuccess({
      res,
      statusCode: 200,
      message: 'Logged in successfully',
      data: result,
    });
  });

  refreshToken = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const token = (req as any).cookies?.refresh_token || req.body?.refreshToken;
    const validatedData = refreshTokenSchema.parse({ refreshToken: token });
    const result = await this.authService.refreshToken(validatedData.refreshToken);

    res.cookie('refresh_token', result.tokens.refreshToken, {
      httpOnly: true,
      secure: this.config.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: this.config.REFRESH_TOKEN_TTL_MS,
    });

    sendSuccess({
      res,
      statusCode: 200,
      message: 'Token refreshed successfully',
      data: result,
    });
  });

  logout = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const token = (req as any).cookies?.refresh_token || req.body?.refreshToken;
    const validatedData = logoutSchema.parse({ refreshToken: token });
    const result = await this.authService.logout(validatedData.refreshToken);

    res.clearCookie('refresh_token', {
      httpOnly: true,
      secure: this.config.NODE_ENV === 'production',
      sameSite: 'lax',
    });

    sendSuccess({
      res,
      statusCode: 200,
      data: result,
    });
  });

  logoutAll = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ status: 'error', message: 'Unauthorized' });
      return;
    }
    const result = await this.authService.logoutAll(req.user.id);

    res.clearCookie('refresh_token', {
      httpOnly: true,
      secure: this.config.NODE_ENV === 'production',
      sameSite: 'lax',
    });

    sendSuccess({
      res,
      statusCode: 200,
      data: result,
    });
  });

  getProfile = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ status: 'error', message: 'Unauthorized' });
      return;
    }
    const profile = await this.authService.getProfile(req.user.id);

    sendSuccess({
      res,
      statusCode: 200,
      data: profile,
    });
  });
}
