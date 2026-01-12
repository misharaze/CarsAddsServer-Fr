import db from "../Models/index.js";

const { Notification } = db;

/* ======================================
   ✅ CRÉER UNE NOTIFICATION (appel interne)
====================================== */
export async function createNotification(userId, text) {
  try {
    return await Notification.create({
      userId,
      text,
      isRead: false
    });
  } catch (e) {
    console.error("Erreur lors de la création de la notification :", e);
  }
}

/* ======================================
   ✅ OBTENIR TOUTES LES NOTIFICATIONS DE L’UTILISATEUR
====================================== */
export async function getNotifications(req, res) {
  try {
    const notifications = await Notification.findAll({
      where: { userId: req.user.id },
      order: [["createdAt", "DESC"]]
    });

    res.json(notifications);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors du chargement des notifications" });
  }
}

/* ======================================
   ✅ NOMBRE DE NOTIFICATIONS NON LUES
====================================== */
export async function getUnreadCount(req, res) {
  try {
    const count = await Notification.count({
      where: {
        userId: req.user.id,
        isRead: false
      }
    });

    res.json({ count });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors du calcul" });
  }
}

/* ======================================
   ✅ MARQUER COMME LU
====================================== */
export async function markAsRead(req, res) {
  try {
    const { id } = req.params;

    await Notification.update(
      { isRead: true },
      { where: { id, userId: req.user.id } }
    );

    res.json({ success: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors de la mise à jour" });
  }
}

/* ======================================
   ✅ SUPPRIMER TOUTES LES NOTIFICATIONS
====================================== */
export async function clearNotifications(req, res) {
  try {
    await Notification.destroy({
      where: { userId: req.user.id }
    });

    res.json({ success: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors de la suppression" });
  }
}
