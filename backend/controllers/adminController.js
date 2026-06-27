const User = require('../models/user');
const Detection = require('../models/detection');

exports.getStats = async (req, res) => {
  try {
    const [totalUsers, totalDetections, fakeCount, realCount] = await Promise.all([
      User.countDocuments(),
      Detection.countDocuments(),
      Detection.countDocuments({ result: 'FAKE' }),
      Detection.countDocuments({ result: 'REAL' })
    ]);

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const dailyTrend = await Detection.aggregate([
      { $match: { uploadedAt: { $gte: sevenDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$uploadedAt' } }, count: { $sum: 1 }, fakeCount: { $sum: { $cond: [{ $eq: ['$result', 'FAKE'] }, 1, 0] } } } },
      { $sort: { _id: 1 } }
    ]);

    const typeBreakdown = await Detection.aggregate([
      { $group: { _id: '$fileType', count: { $sum: 1 } } }
    ]);

    res.json({ totalUsers, totalDetections, fakeCount, realCount, dailyTrend, typeBreakdown, accuracy: 97.3 });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats.' });
  }
};

exports.getUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const users = await User.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(parseInt(limit, 10));
    const total = await User.countDocuments();
    res.json({ users, total });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { isActive, role } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { isActive, role }, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: 'Update failed.' });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Delete failed.' });
  }
};
