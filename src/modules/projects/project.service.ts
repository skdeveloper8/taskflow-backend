import { DataSource } from 'typeorm';
import { AppDataSource } from '../../config/database';
import { Project } from '../../database/entities/Project';
import { Task } from '../../database/entities/Task';
import { TaskStatus } from '../../database/enums/TaskStatus';
import { NotFoundError } from '../../utils/errors';
import { parsePaginationParams, OffsetPaginatedResult } from '../../utils/pagination';
import { CreateProjectInput, UpdateProjectInput } from './dto/project.dto';

export class ProjectService {
  private getProjectRepo(db?: DataSource) {
    return (db || AppDataSource).getRepository(Project);
  }

  private getTaskRepo(db?: DataSource) {
    return (db || AppDataSource).getRepository(Task);
  }

  /**
   * Creates a new project in the tenant database.
   */
  async createProject(
    orgId: string,
    userId: string,
    input: CreateProjectInput,
    db?: DataSource
  ): Promise<Project> {
    const projectRepo = this.getProjectRepo(db);

    const project = projectRepo.create({
      orgId,
      createdBy: userId,
      name: input.name,
      description: input.description,
    });

    return await projectRepo.save(project);
  }

  /**
   * Lists all active projects within the tenant database with pagination.
   */
  async listProjects(
    orgId: string,
    query: Record<string, any>,
    db?: DataSource
  ): Promise<OffsetPaginatedResult<Project>> {
    const { page, limit, skip } = parsePaginationParams(query);
    const projectRepo = this.getProjectRepo(db);

    const qb = projectRepo
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.creator', 'creator')
      .where('project.orgId = :orgId', { orgId })
      .orderBy('project.createdAt', 'DESC')
      .skip(skip)
      .take(limit);

    if (query.search) {
      qb.andWhere('project.name ILIKE :search', { search: `%${query.search}%` });
    }

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      total,
      page,
      limit,
    };
  }

  /**
   * Retrieves a single project by ID.
   */
  async getProjectById(orgId: string, id: string, db?: DataSource): Promise<Project> {
    const projectRepo = this.getProjectRepo(db);

    const project = await projectRepo.findOne({
      where: { id, orgId },
      relations: ['creator'],
    });

    if (!project) {
      throw new NotFoundError('Project not found', 'PROJECT_NOT_FOUND');
    }

    return project;
  }

  /**
   * Updates project details.
   */
  async updateProject(
    orgId: string,
    id: string,
    input: UpdateProjectInput,
    db?: DataSource
  ): Promise<Project> {
    const project = await this.getProjectById(orgId, id, db);

    if (input.name !== undefined) project.name = input.name;
    if (input.description !== undefined) project.description = input.description;

    const projectRepo = this.getProjectRepo(db);
    return await projectRepo.save(project);
  }

  /**
   * Soft-deletes a project within the tenant database.
   */
  async deleteProject(
    orgId: string,
    id: string,
    db?: DataSource
  ): Promise<{ success: boolean; message: string }> {
    const project = await this.getProjectById(orgId, id, db);
    const projectRepo = this.getProjectRepo(db);

    await projectRepo.softRemove(project);

    return {
      success: true,
      message: 'Project and associated tasks deleted successfully',
    };
  }

  /**
   * Returns project dashboard metrics with task counts grouped by status.
   */
  async getProjectDashboard(orgId: string, id: string, db?: DataSource) {
    const project = await this.getProjectById(orgId, id, db);
    const taskRepo = this.getTaskRepo(db);

    const statusCountsRaw = await taskRepo
      .createQueryBuilder('task')
      .select('task.status', 'status')
      .addSelect('COUNT(task.id)', 'count')
      .where('task.projectId = :projectId', { projectId: id })
      .groupBy('task.status')
      .getRawMany();

    const counts: Record<TaskStatus, number> = {
      [TaskStatus.TODO]: 0,
      [TaskStatus.IN_PROGRESS]: 0,
      [TaskStatus.REVIEW]: 0,
      [TaskStatus.DONE]: 0,
    };

    let totalTasks = 0;
    statusCountsRaw.forEach((row) => {
      const count = parseInt(row.count, 10);
      counts[row.status as TaskStatus] = count;
      totalTasks += count;
    });

    const completionRate =
      totalTasks > 0 ? Math.round((counts[TaskStatus.DONE] / totalTasks) * 100) : 0;

    return {
      project: {
        id: project.id,
        name: project.name,
        description: project.description,
        createdAt: project.createdAt,
      },
      stats: {
        total: totalTasks,
        byStatus: counts,
        completionRate: `${completionRate}%`,
      },
    };
  }
}
