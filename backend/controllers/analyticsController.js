const User = require('../models/user');
const Detection = require('../models/detection');

exports.getStats = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const [personalTotal, personalFake, personalReal, totalDetections, totalFake, totalReal] = await Promise.all([
      Detection.countDocuments({ userId: user._id }),
      Detection.countDocuments({ userId: user._id, result: 'FAKE' }),
      Detection.countDocuments({ userId: user._id, result: 'REAL' }),
      Detection.countDocuments(),
      Detection.countDocuments({ result: 'FAKE' }),
      Detection.countDocuments({ result: 'REAL' })
    ]);

    res.json({
      user: {
        name: user.name,
        role: user.role,
        scanCount: user.scanCount
      },
      personal: {
        totalScans: personalTotal,
        fakeCount: personalFake,
        realCount: personalReal
      },
      global: {
        totalDetections,
        fakeCount: totalFake,
        realCount: totalReal
      },
      accuracy: totalDetections ? Math.round((totalReal / totalDetections) * 100 * 100) / 100 : 0
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch analytics.' });
  }
};
