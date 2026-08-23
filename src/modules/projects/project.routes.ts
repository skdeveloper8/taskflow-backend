import { Router } from 'express';
import { ProjectController } from './project.controller';
import { authenticate } from '../../middleware/authenticate';
import { tenantContext } from '../../middleware/tenantContext';
import { requireAdmin } from '../../middleware/authorize';

const router = Router();
const projectController = new ProjectController();

// Apply auth and tenant isolation to all project routes
router.use(authenticate, tenantContext);

/**
 * @route   POST /projects
 * @desc    Create a project in the tenant organization
 */
router.post('/', projectController.create);

/**
 * @route   GET /projects
 * @desc    List all active projects in the organization (offset paginated)
 */
router.get('/', projectController.list);

/**
 * @route   GET /projects/:id/dashboard
 * @desc    Get project summary and task counts grouped by status
 */
router.get('/:id/dashboard', projectController.getDashboard);

/**
 * @route   GET /projects/:id
 * @desc    Get a single project by ID
 */
router.get('/:id', projectController.getById);

/**
 * @route   PATCH /projects/:id
 * @desc    Update project details
 */
router.patch('/:id', projectController.update);

/**
 * @route   DELETE /projects/:id
 * @desc    Soft-delete a project (Org Admins only)
 */
router.delete('/:id', requireAdmin, projectController.delete);

export const projectRouter = router;
