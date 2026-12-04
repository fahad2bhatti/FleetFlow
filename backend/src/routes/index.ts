import { Router } from 'express';
import { authenticate } from '../infra/middleware/authenticate';
import { authRouter } from './auth.routes';
import { adminRouter } from './admin.routes';
import { fleetRouter } from './fleet.routes';
import { tripsRouter } from './trips.routes';
import { financeRouter } from './finance.routes';
import { insightsRouter } from './insights.routes';
import { applicationsRouter } from './applications.routes';

/**
 * All routes. Public: GET /ping, POST /register, POST /login.
 * Everything else goes through authenticate() first, then each route checks permissions.
 */
export const apiRouter = Router();

apiRouter.use(authRouter); // public + /me
apiRouter.use(authenticate); // <- every route below needs a valid JWT
apiRouter.use(adminRouter);
apiRouter.use(fleetRouter);
apiRouter.use(tripsRouter);
apiRouter.use(financeRouter);
apiRouter.use(insightsRouter);
apiRouter.use(applicationsRouter);
