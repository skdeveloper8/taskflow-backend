import request from 'supertest';
import { createApp } from '../../src/api/app';
import { generateAccessToken } from '../../src/utils/jwt';
import { TaskService } from '../../src/modules/tasks/task.service';
import * as emailQueueModule from '../../src/queue/email.queue';
import { TaskStatus } from '../../src/database/enums/TaskStatus';
import { TaskPriority } from '../../src/database/enums/TaskPriority';
import { tenantDbService } from '../../src/config/tenantDatabase.service';

const app = createApp();

describe('Integration Tests: Tasks & BullMQ Notification Jobs', () => {
  const userId = '11111111-1111-1111-1111-111111111111';
  const orgId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const projectId = '22222222-2222-2222-2222-222222222222';
  const taskId = '33333333-3333-3333-3333-333333333333';
  const assigneeId = '44444444-4444-4444-4444-444444444444';

  const userToken = generateAccessToken({
    userId,
    email: 'alice@acme.com',
  });

  beforeEach(() => {
    jest.spyOn(tenantDbService, 'getDefaultDB').mockResolvedValue({
      getRepository: jest.fn().mockReturnValue({
        findOne: jest.fn().mockResolvedValue({
          orgId,
          userId,
          role: 'member',
        }),
      }),
    } as any);
  });

  it('GET /tasks should return paginated list of tasks with total count', async () => {
    jest.spyOn(TaskService.prototype, 'listTasks').mockResolvedValueOnce({
      data: [
        {
          id: taskId,
          projectId,
          title: 'Design BullMQ Job Flow',
          status: TaskStatus.IN_PROGRESS,
          priority: TaskPriority.HIGH,
        } as any,
      ],
      total: 1,
      page: 1,
      limit: 20,
    });

    const res = await request(app)
      .get('/tasks')
      .set('Authorization', `Bearer ${userToken}`)
      .set('x-org-id', orgId);

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].title).toBe('Design BullMQ Job Flow');
  });

  it('★ Bonus: POST /tasks/:id/assign should assign user AND enqueue a BullMQ notification job', async () => {
    const enqueueSpy = jest
      .spyOn(emailQueueModule, 'enqueueTaskAssignmentEmail')
      .mockResolvedValueOnce('assignment-3333-4444-17000');

    jest.spyOn(TaskService.prototype, 'assignUser').mockResolvedValueOnce({
      task: {
        id: taskId,
        projectId,
        title: 'Design BullMQ Job Flow',
        status: TaskStatus.TODO,
        priority: TaskPriority.URGENT,
      } as any,
      jobId: 'assignment-3333-4444-17000',
    });

    const res = await request(app)
      .post(`/tasks/${taskId}/assign`)
      .set('Authorization', `Bearer ${userToken}`)
      .set('x-org-id', orgId)
      .send({ userId: assigneeId });

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(taskId);
    expect(res.body.jobId).toBe('assignment-3333-4444-17000');
  });

  it('GET /jobs/:id should return job status and metadata', async () => {
    jest.spyOn(emailQueueModule, 'getJobStatus').mockResolvedValueOnce({
      id: 'assignment-3333-4444-17000',
      name: 'send_task_assignment_email',
      status: 'completed',
      data: {
        taskId,
        taskTitle: 'Design BullMQ Job Flow',
        assigneeEmail: 'bob@acme.com',
      },
      attemptsMade: 1,
      maxAttempts: 3,
      failedReason: null,
      createdAt: '2026-08-22T10:10:00.000Z',
      processedAt: '2026-08-22T10:10:00.200Z',
      finishedAt: '2026-08-22T10:10:00.500Z',
    });

    const res = await request(app)
      .get('/jobs/assignment-3333-4444-17000')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('completed');
    expect(res.body.data.attemptsMade).toBe(1);
    expect(res.body.data.name).toBe('send_task_assignment_email');
  });
});
