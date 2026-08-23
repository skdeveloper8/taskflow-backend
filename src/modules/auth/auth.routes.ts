import { Router } from "express";
import { AuthController } from "./auth.controller";
import { authRateLimiter } from "../../middleware/rateLimiter";
import { authenticate } from "../../middleware/authenticate";

const router = Router();
const authController = new AuthController();
/**
 * @route   POST /auth/logout-all
 * @desc    Revoke all active sessions for authenticated user across all devices
 * @access  Private
 */
router.post("/logout-all", authenticate, authController.logoutAll);

/**
 * @route   GET /auth/me
 * @desc    Get current user profile and memberships
 * @access  Private
 */
router.get("/me", authenticate, authController.getProfile);

// Apply rate limiter: 10 requests / minute / IP
router.use(authRateLimiter); // it will work for all the below endpoints

/**
 * @route   POST /auth/register
 * @desc    Register a new user and create an organization
 * @access  Public
 */
router.post("/register", authController.register);

/**
 * @route   POST /auth/login
 * @desc    Authenticate user and issue JWT + Refresh token
 * @access  Public
 */
router.post("/login", authController.login);

/**
 * @route   POST /auth/refresh
 * @desc    Refresh access token and rotate refresh token
 * @access  Public
 */
router.post("/refresh", authController.refreshToken);

/**
 * @route   POST /auth/logout
 * @desc    Revoke a refresh token
 * @access  Public / Authenticated
 */
router.post("/logout", authController.logout);

export const authRouter = router;
