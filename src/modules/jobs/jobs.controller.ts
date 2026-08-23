import { Request, Response } from 'express';
import { getJobStatus } from '../../queue/email.queue';
import { sendSuccess } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';

export class JobsController {
  getJobById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const jobId = req.params.id;
    const jobStatus = await getJobStatus(jobId);

    sendSuccess({
      res,
      statusCode: 200,
      data: jobStatus,
    });
  });
}
