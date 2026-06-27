const express = require('express');
const router = express.Router();
const detectionController = require('../controllers/detectionController');
const { protect } = require('../middleware/auth');

router.post('/upload', protect, (req, res, next) => {
  detectionController.upload(req, res, err => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, detectionController.detectMedia);

router.get('/history', protect, detectionController.getHistory);
router.get('/:id', protect, detectionController.getDetection);
router.delete('/:id', protect, detectionController.deleteDetection);

module.exports = router;
