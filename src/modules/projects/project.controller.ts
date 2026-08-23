import { Request, Response } from 'express';
import { ProjectService } from './project.service';
import { createProjectSchema, updateProjectSchema } from './dto/project.dto';
import { sendSuccess } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';

export class ProjectController {
  private projectService = new ProjectService();

  create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const validatedData = createProjectSchema.parse(req.body);
    const project = await this.projectService.createProject(
      req.tenant!.orgId,
      req.user!.id,
      validatedData,
      req.db
    );

    sendSuccess({
      res,
      statusCode: 201,
      message: 'Project created successfully',
      data: project,
    });
  });

  list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await this.projectService.listProjects(
      req.tenant!.orgId,
      req.query,
      req.db
    );
    res.status(200).json(result);
  });

  getById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const project = await this.projectService.getProjectById(
      req.tenant!.orgId,
      req.params.id,
      req.db
    );

    sendSuccess({
      res,
      statusCode: 200,
      data: project,
    });
  });

  update = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const validatedData = updateProjectSchema.parse(req.body);
    const project = await this.projectService.updateProject(
      req.tenant!.orgId,
      req.params.id,
      validatedData,
      req.db
    );

    sendSuccess({
      res,
      statusCode: 200,
      message: 'Project updated successfully',
      data: project,
    });
  });

  delete = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await this.projectService.deleteProject(
      req.tenant!.orgId,
      req.params.id,
      req.db
    );

    sendSuccess({
      res,
      statusCode: 200,
      data: result,
    });
  });

  getDashboard = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const dashboard = await this.projectService.getProjectDashboard(
      req.tenant!.orgId,
      req.params.id,
      req.db
    );

    sendSuccess({
      res,
      statusCode: 200,
      data: dashboard,
    });
  });
}
