import { Request, Response } from 'express';
import { TaskService } from './task.service';
import {
  createTaskSchema,
  updateTaskSchema,
  assignTaskSchema,
  bulkStatusUpdateSchema,
} from './dto/task.dto';
import { sendSuccess } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';

export class TaskController {
  private taskService = new TaskService();

  create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const payload = {
      ...req.body,
      projectId: req.params.projectId || req.body.projectId,
    };

    const validatedData = createTaskSchema.parse(payload);
    const result = await this.taskService.createTask(
      req.tenant!.orgId,
      req.user!.id,
      validatedData,
      req.db
    );

    sendSuccess({
      res,
      statusCode: 201,
      message: 'Task created successfully',
      data: result.task,
      enqueuedJobIds: result.enqueuedJobIds,
    });
  });

  list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const query = {
      ...req.query,
      ...(req.params.projectId ? { projectId: req.params.projectId } : {}),
    };

    const result = await this.taskService.listTasks(req.tenant!.orgId, query, req.db);
    res.status(200).json(result);
  });

  getById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const task = await this.taskService.getTaskById(req.tenant!.orgId, req.params.id, req.db);

    sendSuccess({
      res,
      statusCode: 200,
      data: task,
    });
  });

  update = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const validatedData = updateTaskSchema.parse(req.body);
    const task = await this.taskService.updateTask(
      req.tenant!.orgId,
      req.params.id,
      validatedData,
      req.db
    );

    sendSuccess({
      res,
      statusCode: 200,
      message: 'Task updated successfully',
      data: task,
    });
  });

  delete = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await this.taskService.deleteTask(req.tenant!.orgId, req.params.id, req.db);

    sendSuccess({
      res,
      statusCode: 200,
      data: result,
    });
  });

  assignUser = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const validatedData = assignTaskSchema.parse(req.body);
    const result = await this.taskService.assignUser(
      req.tenant!.orgId,
      req.user!.id,
      req.params.id,
      validatedData.userId,
      req.db
    );

    sendSuccess({
      res,
      statusCode: 200,
      message: 'User assigned to task and email notification job enqueued',
      data: result.task,
      jobId: result.jobId,
    });
  });

  unassignUser = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const userId = req.params.userId || req.body.userId;
    const validatedData = assignTaskSchema.parse({ userId });

    const task = await this.taskService.unassignUser(
      req.tenant!.orgId,
      req.params.id,
      validatedData.userId,
      req.db
    );

    sendSuccess({
      res,
      statusCode: 200,
      message: 'User unassigned from task successfully',
      data: task,
    });
  });

  bulkUpdateStatus = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const validatedData = bulkStatusUpdateSchema.parse(req.body);
    const result = await this.taskService.bulkUpdateStatus(
      req.tenant!.orgId,
      validatedData,
      req.db
    );

    sendSuccess({
      res,
      statusCode: 200,
      message: 'Bulk status update completed',
      data: result,
    });
  });
}
