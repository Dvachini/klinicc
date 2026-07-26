import User from '../models/User.js';

// GET /api/admin/users
const getUsers = async (req, res) => {
  const users = await User.find({ role: 'user' })
    .select('name email status createdAt')
    .sort({ createdAt: -1 })
    .lean();
  return res.json({ users });
};

// PATCH /api/admin/users/:id
const updateUser = async (req, res) => {
  if (!['approved', 'rejected'].includes(req.body.status)) {
    return res.status(400).json({ msg: 'Status tidak sah.' });
  }

  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: 'user' },
    { status: req.body.status },
    { returnDocument: 'after' },
  );
  if (!user) return res.status(404).json({ msg: 'Pengguna tidak ditemui.' });
  return res.json({ user: { id: user.id, status: user.status } });
};

export { getUsers, updateUser };
