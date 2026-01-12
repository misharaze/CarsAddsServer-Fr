import db from "../Models/index.js";

const { Favorite, Listing, User } = db;

class ProfilController {

  // 🔹 GET /api/user/profile
  async getProfile(req, res) {
    try {
      const userId = req.user.id;

      const user = await User.findByPk(userId, {
        attributes: [
          "id",
          "name",
          "email",
          "role",
          "avatar",
          "phone",
          "city",
          "about"
        ]
      });

      if (!user) {
        return res.status(404).json({ message: "Utilisateur introuvable" });
      }

      const listings = await Listing.findAll({
        where: { userId },
        attributes: ["id", "brand", "model", "price"]
      });

      const favoritesCount = await Favorite.count({
        where: { userId }
      });

      res.json({
        user,
        stats: {
          listings: listings.length,
          favorites: favoritesCount,
          lastMonth: listings.length // valeur temporaire
        },
        listings
      });

    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Erreur du profil" });
    }
  }

  // 🔹 PUT /api/user/profile
  async updateProfile(req, res) {
    try {
      const userId = req.user.id;
      const { name, phone, city, about, avatar } = req.body;

      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ message: "Utilisateur introuvable" });
      }

      await user.update({
        name,
        phone,
        city,
        about,
        avatar
      });

      res.json({ message: "Profil mis à jour", user });

    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Erreur lors de la mise à jour du profil" });
    }
  }

  // 🔹 POST /api/user/avatar
  async uploadAvatar(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "Aucun fichier téléchargé" });
      }

      const user = await User.findByPk(req.user.id);
      if (!user) {
        return res.status(404).json({ message: "Utilisateur introuvable" });
      }

      const avatarPath = `/uploads/avatars/${req.file.filename}`;

      await user.update({ avatar: avatarPath });

      res.json({
        message: "Avatar mis à jour",
        avatar: avatarPath
      });

    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Erreur lors du téléchargement de l’avatar" });
    }
  }
}

export default new ProfilController();
