import { Router } from 'express';
import { PROBLEM_NUMBER, ROLL_NO, COMMIT_HASH } from '../config.js';

const router = Router();

// Required health check endpoint for Render and evaluator
router.get('/health', (req, res) => {
  res.json({
    roll_no: process.env.ROLL_NO || ROLL_NO,
    problem: PROBLEM_NUMBER,
    commit: (process.env.RENDER_GIT_COMMIT || COMMIT_HASH).slice(0, 7)
  });
});

export default router;
