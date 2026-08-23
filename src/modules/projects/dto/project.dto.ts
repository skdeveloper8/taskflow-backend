import { z } from 'zod';

export const createProjectSchema = z.object({
  name: z.string().min(1, 'Project name is required').max(200),
  description: z.string().max(2000).optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z.object({
  name: z.string().min(1, 'Project name cannot be empty').max(200).optional(),
  description: z.string().max(2000).optional(),
});

export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
