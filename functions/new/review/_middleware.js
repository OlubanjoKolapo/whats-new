import { requireAuth } from '../../../lib/auth.js';

export const onRequest = requireAuth;
