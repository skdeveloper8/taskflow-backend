import { DataSource } from 'typeorm';
import { AppDataSource } from '../../config/database';
import { tenantDbService } from '../../config/tenantDatabase.service';
import { Task } from '../../database/entities/Task';
import { Project } from '../../database/entities/Project';
import { User } from '../../database/entities/User';
import { OrgMember } from '../../database/entities/OrgMember';
import { TaskAssignment } from '../../database/entities/TaskAssignment';
import { NotFoundError, BadRequestError } from '../../utils/errors';
import {
  parsePaginationParams,
  encodeCursor,
  decodeCursor,
  OffsetPaginatedResult,
  CursorPaginatedResult,
} from '../../utils/pagination';
import {
  CreateTaskInput,
  UpdateTaskInput,
  BulkStatusUpdateInput,
} from './dto/task.dto';
import { enqueueTaskAssignmentEmail } from '../../queue/email.queue';

export class TaskService {
  private getDb(db?: DataSource) {
    return db || AppDataSource;
  }

  /**
   * Helper to access Company DB for global user / org data.
   */
  private async getCompanyDb() {
    return await tenantDbService.getDefaultDB();
  }

  /**
   * Creates a task under a project in the tenant database, ensuring organization boundary checks.
   */
  async createTask(
    orgId: string,
    creatorId: string,
    input: CreateTaskInput,
    db?: DataSource
  ): Promise<{ task: Task; enqueuedJobIds: string[] }> {
    const activeDb = this.getDb(db);
    const companyDb = await this.getCompanyDb();

    const projectRepo = activeDb.getRepository(Project);
    const memberRepo = companyDb.getRepository(OrgMember);
    const userRepo = companyDb.getRepository(User);

    // 1. Verify project exists in tenant database
    const project = await projectRepo.findOne({
      where: { id: input.projectId, orgId },
    });

    if (!project) {
      throw new NotFoundError('Project not found in your organization', 'PROJECT_NOT_FOUND');
    }

    const creator = await userRepo.findOne({ where: { id: creatorId } });

    // 2. Validate assignees belong to same org in Company DB
    const assigneeUsers: User[] = [];
    if (input.assigneeIds && input.assigneeIds.length > 0) {
      for (const assigneeId of input.assigneeIds) {
        const isMember = await memberRepo.findOne({
          where: { orgId, userId: assigneeId },
        });
        if (!isMember) {
          throw new BadRequestError(
            `Assignee ${assigneeId} does not belong to this organization`,
            'ASSIGNEE_NOT_IN_ORGANIZATION',
            { userId: assigneeId, orgId }
          );
        }

        const u = await userRepo.findOne({ where: { id: assigneeId } });
        if (u) assigneeUsers.push(u);
      }
    }

    const enqueuedJobIds: string[] = [];

    const savedTask = await activeDb.transaction(async (manager) => {
      const task = manager.create(Task, {
        projectId: input.projectId,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
        createdBy: creatorId,
      });

      const result = await manager.save(task);

      if (input.assigneeIds && input.assigneeIds.length > 0) {
        const assignments = input.assigneeIds.map((assigneeId) =>
          manager.create(TaskAssignment, {
            taskId: result.id,
            userId: assigneeId,
          })
        );
        await manager.save(assignments);
      }

      return result;
    });

    // 3. Asynchronously enqueue email notification jobs
    for (const assignee of assigneeUsers) {
      try {
        const jobId = await enqueueTaskAssignmentEmail({
          taskId: savedTask.id,
          taskTitle: savedTask.title,
          taskPriority: savedTask.priority,
          taskDueDate: savedTask.dueDate ? savedTask.dueDate.toISOString() : null,
          assigneeId: assignee.id,
          assigneeEmail: assignee.email,
          assigneeName: assignee.name,
          assignedById: creatorId,
          assignedByName: creator?.name || 'A team member',
          projectName: project.name,
          orgId,
          assignedAt: new Date().toISOString(),
        });
        enqueuedJobIds.push(jobId);
      } catch (enqueueError) {
        console.error(`⚠️ Failed to enqueue email job for assignee ${assignee.email}:`, enqueueError);
      }
    }

    const fullTask = await this.getTaskById(orgId, savedTask.id, activeDb);
    return { task: fullTask, enqueuedJobIds };
  }

  /**
   * Lists tasks with rich filtering, full-text search, and dual pagination in tenant DB.
   */
  async listTasks(
    orgId: string,
    query: Record<string, any>,
    db?: DataSource
  ): Promise<OffsetPaginatedResult<Task> | CursorPaginatedResult<Task>> {
    const { page, limit, skip, cursor } = parsePaginationParams(query);
    const activeDb = this.getDb(db);
    const taskRepo = activeDb.getRepository(Task);

    const qb = taskRepo
      .createQueryBuilder('task')
      .innerJoinAndSelect('task.project', 'project', 'project.orgId = :orgId', { orgId })
      .leftJoinAndSelect('task.creator', 'creator')
      .leftJoinAndSelect('task.assignments', 'assignments')
      .leftJoinAndSelect('assignments.user', 'assigneeUser');

    if (query.projectId) {
      qb.andWhere('task.projectId = :projectId', { projectId: query.projectId });
    }

    if (query.status) {
      const statuses = (query.status as string).split(',').map((s) => s.trim());
      qb.andWhere('task.status IN (:...statuses)', { statuses });
    }

    if (query.priority) {
      const priorities = (query.priority as string).split(',').map((p) => p.trim());
      qb.andWhere('task.priority IN (:...priorities)', { priorities });
    }

    if (query.assigneeId) {
      qb.andWhere(
        'EXISTS (SELECT 1 FROM task_assignments ta WHERE ta.task_id = task.id AND ta.user_id = :assigneeId)',
        { assigneeId: query.assigneeId }
      );
    }

    if (query.dueDateFrom) {
      qb.andWhere('task.dueDate >= :dueDateFrom', { dueDateFrom: new Date(query.dueDateFrom) });
    }
    if (query.dueDateTo) {
      qb.andWhere('task.dueDate <= :dueDateTo', { dueDateTo: new Date(query.dueDateTo) });
    }

    const searchTerm = query.q || query.search;
    if (searchTerm) {
      qb.andWhere("task.search_vector @@ plainto_tsquery('english', :searchTerm)", {
        searchTerm,
      });
    }

    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (decoded) {
        qb.andWhere(
          '(task.createdAt < :cursorDate OR (task.createdAt = :cursorDate AND task.id < :cursorId))',
          {
            cursorDate: decoded.createdAt,
            cursorId: decoded.id,
          }
        );
      }

      qb.orderBy('task.createdAt', 'DESC')
        .addOrderBy('task.id', 'DESC')
        .take(limit + 1);

      const items = await qb.getMany();
      const hasNextPage = items.length > limit;
      const data = hasNextPage ? items.slice(0, limit) : items;

      let next_cursor: string | null = null;
      if (hasNextPage && data.length > 0) {
        const lastItem = data[data.length - 1];
        next_cursor = encodeCursor({ id: lastItem.id, createdAt: lastItem.createdAt });
      }

      return {
        data,
        next_cursor,
      };
    }

    qb.orderBy('task.createdAt', 'DESC')
      .skip(skip)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      total,
      page,
      limit,
    };
  }

  /**
   * Retrieves a single task by ID.
   */
  async getTaskById(orgId: string, id: string, db?: DataSource): Promise<Task> {
    const activeDb = this.getDb(db);
    const taskRepo = activeDb.getRepository(Task);

    const task = await taskRepo
      .createQueryBuilder('task')
      .innerJoinAndSelect('task.project', 'project', 'project.orgId = :orgId', { orgId })
      .leftJoinAndSelect('task.creator', 'creator')
      .leftJoinAndSelect('task.assignments', 'assignments')
      .leftJoinAndSelect('assignments.user', 'assigneeUser')
      .leftJoinAndSelect('task.comments', 'comments')
      .leftJoinAndSelect('comments.author', 'commentAuthor')
      .where('task.id = :id', { id })
      .orderBy('comments.createdAt', 'ASC')
      .getOne();

    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    return task;
  }

  /**
   * Updates task details.
   */
  async updateTask(orgId: string, id: string, input: UpdateTaskInput, db?: DataSource): Promise<Task> {
    const activeDb = this.getDb(db);
    const task = await this.getTaskById(orgId, id, activeDb);

    if (input.title !== undefined) task.title = input.title;
    if (input.description !== undefined) task.description = input.description || undefined;
    if (input.status !== undefined) task.status = input.status;
    if (input.priority !== undefined) task.priority = input.priority;
    if (input.dueDate !== undefined) {
      task.dueDate = input.dueDate ? new Date(input.dueDate) : undefined;
    }

    const taskRepo = activeDb.getRepository(Task);
    await taskRepo.save(task);
    return await this.getTaskById(orgId, id, activeDb);
  }

  /**
   * Soft-deletes a task.
   */
  async deleteTask(orgId: string, id: string, db?: DataSource): Promise<{ success: boolean; message: string }> {
    const activeDb = this.getDb(db);
    const task = await this.getTaskById(orgId, id, activeDb);
    const taskRepo = activeDb.getRepository(Task);

    await taskRepo.softRemove(task);

    return {
      success: true,
      message: 'Task deleted successfully',
    };
  }

  /**
   * Assigns user to a task, checks membership in Company DB, and enqueues BullMQ job.
   */
  async assignUser(
    orgId: string,
    assignerId: string,
    taskId: string,
    userId: string,
    db?: DataSource
  ): Promise<{ task: Task; jobId: string }> {
    const activeDb = this.getDb(db);
    const companyDb = await this.getCompanyDb();

    const task = await this.getTaskById(orgId, taskId, activeDb);
    const memberRepo = companyDb.getRepository(OrgMember);
    const userRepo = companyDb.getRepository(User);
    const assignRepo = activeDb.getRepository(TaskAssignment);

    // Validate assignee belongs to same organization in Company DB
    const membership = await memberRepo.findOne({
      where: { orgId, userId },
    });

    if (!membership) {
      throw new BadRequestError(
        'The assigned user must belong to the same organization as the task',
        'ASSIGNEE_NOT_IN_ORGANIZATION',
        { userId, orgId }
      );
    }

    const assigneeUser = await userRepo.findOne({ where: { id: userId } });
    if (!assigneeUser) {
      throw new NotFoundError('Assignee user not found', 'USER_NOT_FOUND');
    }

    const assignerUser = await userRepo.findOne({ where: { id: assignerId } });

    // Persist assignment in tenant DB
    const existing = await assignRepo.findOne({
      where: { taskId, userId },
    });

    if (!existing) {
      const assignment = assignRepo.create({ taskId, userId });
      await assignRepo.save(assignment);
    }

    // Enqueue notification job
    const jobId = await enqueueTaskAssignmentEmail({
      taskId: task.id,
      taskTitle: task.title,
      taskPriority: task.priority,
      taskDueDate: task.dueDate ? task.dueDate.toISOString() : null,
      assigneeId: assigneeUser.id,
      assigneeEmail: assigneeUser.email,
      assigneeName: assigneeUser.name,
      assignedById: assignerId,
      assignedByName: assignerUser?.name || 'A team member',
      projectName: task.project.name,
      orgId,
      assignedAt: new Date().toISOString(),
    });

    const updatedTask = await this.getTaskById(orgId, taskId, activeDb);

    return {
      task: updatedTask,
      jobId,
    };
  }

  /**
   * Unassigns user from a task.
   */
  async unassignUser(orgId: string, taskId: string, userId: string, db?: DataSource): Promise<Task> {
    const activeDb = this.getDb(db);
    await this.getTaskById(orgId, taskId, activeDb);
    const assignRepo = activeDb.getRepository(TaskAssignment);

    await assignRepo.delete({ taskId, userId });

    return await this.getTaskById(orgId, taskId, activeDb);
  }

  /**
   * Bulk status update for multiple task IDs within the tenant DB.
   */
  async bulkUpdateStatus(
    orgId: string,
    input: BulkStatusUpdateInput,
    db?: DataSource
  ): Promise<{ updatedCount: number; status: string }> {
    const activeDb = this.getDb(db);
    const taskRepo = activeDb.getRepository(Task);

    const validTasks = await taskRepo
      .createQueryBuilder('task')
      .innerJoin('task.project', 'project', 'project.orgId = :orgId', { orgId })
      .where('task.id IN (:...taskIds)', { taskIds: input.taskIds })
      .select('task.id')
      .getMany();

    const validTaskIds = validTasks.map((t) => t.id);

    if (validTaskIds.length === 0) {
      throw new NotFoundError('None of the specified tasks were found in your organization', 'TASKS_NOT_FOUND');
    }

    await taskRepo
      .createQueryBuilder()
      .update(Task)
      .set({ status: input.status, updatedAt: new Date() })
      .where('id IN (:...validTaskIds)', { validTaskIds })
      .execute();

    return {
      updatedCount: validTaskIds.length,
      status: input.status,
    };
  }
}
