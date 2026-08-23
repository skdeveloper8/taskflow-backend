import { Router } from 'express';
import { JobsController } from './jobs.controller';
import { authenticate } from '../../middleware/authenticate';

const router = Router();
const jobsController = new JobsController();

/**
 * @route   GET /jobs/:id
 * @desc    Get current status and metadata for a background job (pending, active, completed, failed)
 * @access  Private (Authenticated user)
 */
router.get('/:id', authenticate, jobsController.getJobById);

export const jobsRouter = router;
