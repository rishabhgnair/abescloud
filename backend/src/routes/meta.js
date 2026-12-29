import { Router } from 'express';
import {
  OS_IMAGES,
  HOST_COUNT,
  HOST_PHYSICAL_CORES,
  HOST_RAM_GB,
  CPU_OVERCOMMIT,
  HOST_VCPU,
  PRICE_PER_VCPU_HOUR,
  PRICE_PER_RAM_GB_HOUR,
  HOST_IDLE_WATTS
} from '../config.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/images — OS image catalogue from config.js
router.get('/images', requireAuth, (req, res) => {
  res.json({ images: OS_IMAGES });
});

// GET /api/config/public — non-secret cluster parameters from config.js
router.get('/config/public', (req, res) => {
  res.json({
    hostCount: HOST_COUNT,
    hostPhysicalCores: HOST_PHYSICAL_CORES,
    hostRamGb: HOST_RAM_GB,
    cpuOvercommit: CPU_OVERCOMMIT,
    hostVcpu: HOST_VCPU,
    pricePerVcpuHour: PRICE_PER_VCPU_HOUR,
    pricePerRamGbHour: PRICE_PER_RAM_GB_HOUR,
    hostIdleWatts: HOST_IDLE_WATTS
  });
});

export default router;
