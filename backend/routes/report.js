const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { protect } = require('../middleware/auth');

router.get('/:detectionId', protect, reportController.generateReport);

module.exports = router;
