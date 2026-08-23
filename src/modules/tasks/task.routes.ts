import { Router } from 'express';
import { TaskController } from './task.controller';
import { authenticate } from '../../middleware/authenticate';
import { tenantContext } from '../../middleware/tenantContext';

const router = Router({ mergeParams: true });
const taskController = new TaskController();

// Apply auth and tenant isolation to all task routes
router.use(authenticate, tenantContext);

/**
 * @route   PATCH /tasks/bulk-status
 * @desc    ★ Bonus: Bulk update status for multiple tasks within the tenant organization
 */
router.patch('/bulk-status', taskController.bulkUpdateStatus);

/**
 * @route   POST /tasks or /projects/:projectId/tasks
 * @desc    Create a new task in a project belonging to the organization
 */
router.post('/', taskController.create);

/**
 * @route   GET /tasks or /projects/:projectId/tasks
 * @desc    List tasks with filters (status, priority, assignee, due date, full-text search) & pagination
 */
router.get('/', taskController.list);

/**
 * @route   GET /tasks/:id
 * @desc    Get a single task with assignees, comments, and project details
 */
router.get('/:id', taskController.getById);

/**
 * @route   PATCH /tasks/:id
 * @desc    Update task fields
 */
router.patch('/:id', taskController.update);

/**
 * @route   DELETE /tasks/:id
 * @desc    Soft-delete a task
 */
router.delete('/:id', taskController.delete);

/**
 * @route   POST /tasks/:id/assign
 * @desc    Assign a user to task (validates user belongs to same org)
 */
router.post('/:id/assign', taskController.assignUser);

/**
 * @route   POST /tasks/:id/unassign or DELETE /tasks/:id/assign/:userId
 * @desc    Unassign a user from task
 */
router.post('/:id/unassign', taskController.unassignUser);
router.delete('/:id/assign/:userId', taskController.unassignUser);

export const taskRouter = router;
