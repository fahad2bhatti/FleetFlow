import { Router } from 'express';
import { applicationService } from '../application/services/application.service';
import { applicationDecisionSchema, applicationSchema } from '../application/dtos/schemas';
import { ctxOf } from '../infra/middleware/authenticate';
import { permit } from '../infra/middleware/authorize';
import { validate } from '../infra/middleware/validate';
import { asyncHandler, created, ok } from '../infra/utils/http';
import { byId, idOf, listQ, q } from './helpers';

/**
 * Applicant flow.
 *  POST /applications        applicant sends a request for a post
 *  GET  /applications/mine   applicant sees his own requests
 *  GET  /applications        Super Admin lists all requests
 *  POST /applications/:id/decision   Super Admin approves (chooses role) or rejects
 */
export const applicationsRouter = Router();

applicationsRouter.post('/applications', permit('applications', 'create'), validate({ body: applicationSchema }), asyncHandler(async (req, res) => {
  created(res, await applicationService.apply(ctxOf(req), req.body));
}));

applicationsRouter.get('/applications/mine', permit('applications', 'create'), asyncHandler(async (req, res) => {
  ok(res, await applicationService.mine(ctxOf(req)));
}));

applicationsRouter.get('/applications', permit('applications', 'view'), listQ, asyncHandler(async (req, res) => {
  const { data, meta } = await applicationService.list(ctxOf(req), q(req));
  ok(res, data, { meta });
}));

applicationsRouter.post('/applications/:id/decision', permit('applications', 'update'), byId, validate({ body: applicationDecisionSchema }), asyncHandler(async (req, res) => {
  ok(res, await applicationService.decide(ctxOf(req), idOf(req), req.body));
}));
