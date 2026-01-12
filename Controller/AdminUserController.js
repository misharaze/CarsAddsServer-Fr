import db from "../Models/index.js";
const { User } = db;

/* ===== GET USERS ===== */
export const getUsers = async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: ["id", "name", "email", "role", "isBanned", "createdAt"],
      order: [["id", "DESC"]]
    });

    res.json({
      items: users,
      total: users.length
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors du chargement des utilisateurs" });
  }
};

/* ===== UPDATE ROLE ===== */
export const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    const user = await User.findByPk(req.params.id);

    if (!user) {
      return res.status(404).json({ error: "Utilisateur introuvable" });
    }

    user.role = role;
    await user.save();

    res.json({ success: true, user });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors de la mise à jour du rôle" });
  }
};

/* ===== BAN / UNBAN ===== */
export const toggleBan = async (req, res) => {
  try {
    const { isBanned } = req.body;
    const user = await User.findByPk(req.params.id);

    if (!user) {
      return res.status(404).json({ error: "Utilisateur introuvable" });
    }

    user.isBanned = isBanned;
    await user.save();

    res.json({ success: true, user });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors du blocage de l'utilisateur" });
  }
};

/* ===== DELETE USER ===== */
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);

    if (!user) {
      return res.status(404).json({ error: "Utilisateur introuvable" });
    }

    await user.destroy();
    res.json({ success: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors de la suppression de l'utilisateur" });
  }
};
