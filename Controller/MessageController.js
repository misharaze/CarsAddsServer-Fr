import db from "../Models/index.js";
import { Op } from "sequelize";

const { Message, Conversation, User, Listing, Notification } = db;

/* ============================
   CRÉER UN MESSAGE
============================ */
export async function createMessage(req, res) {
  try {
    const { conversationId, text } = req.body;
    const senderId = req.user.id;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: "Le message est vide" });
    }

    const conversation = await Conversation.findByPk(conversationId);

    if (!conversation) {
      return res.status(404).json({ error: "Conversation introuvable" });
    }

    if (![conversation.user1Id, conversation.user2Id].includes(senderId)) {
      return res.status(403).json({ error: "Accès refusé" });
    }

    // création du message
    const message = await Message.create({
      conversationId,
      senderId,
      text,
      isRead: false
    });

    // mise à jour du dernier message
    await conversation.update({ lastMessage: text });

    // 🔔 déterminer le destinataire
    const receiverId =
      senderId === conversation.user1Id
        ? conversation.user2Id
        : conversation.user1Id;

    // 🔔 créer une notification
    await Notification.create({
      userId: receiverId,
      type: "message",
      text: "Nouveau message",
      entityId: conversation.id
    });

    res.json(message);
  } catch (err) {
    console.error("createMessage error:", err);
    res.status(500).json({ error: "Erreur lors de l’envoi du message" });
  }
}

/* ============================
   LISTE DES CONVERSATIONS
============================ */
export async function getConversations(req, res) {
  try {
    const userId = req.user.id;

    const conversations = await Conversation.findAll({
      where: {
        [Op.or]: [{ user1Id: userId }, { user2Id: userId }]
      },
      include: [
        {
          model: User,
          as: "user1",
          attributes: ["id", "name"]
        },
        {
          model: User,
          as: "user2",
          attributes: ["id", "name"]
        },
        {
          model: Listing,
          attributes: ["id", "brand", "model"]
        }
      ],
      order: [["updatedAt", "DESC"]]
    });

    const result = await Promise.all(
      conversations.map(async convo => {
        const otherUser =
          convo.user1Id === userId ? convo.user2 : convo.user1;

        const unreadCount = await Message.count({
          where: {
            conversationId: convo.id,
            isRead: false,
            senderId: { [Op.ne]: userId }
          }
        });

        return {
          id: convo.id,
          listing: convo.Listing,
          lastMessage: convo.lastMessage,
          otherUser,
          unreadCount
        };
      })
    );

    res.json(result);
  } catch (err) {
    console.error("getConversations error:", err);
    res.status(500).json({ error: "Erreur lors du chargement des conversations" });
  }
}

/* ============================
   MESSAGES D’UNE CONVERSATION
============================ */
export async function getMessages(req, res) {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const conversation = await Conversation.findByPk(id);

    if (!conversation) {
      return res.status(404).json({ error: "Conversation introuvable" });
    }

    if (![conversation.user1Id, conversation.user2Id].includes(userId)) {
      return res.status(403).json({ error: "Accès refusé" });
    }

    const messages = await Message.findAll({
      where: { conversationId: id },
      order: [["createdAt", "ASC"]]
    });

    // marquer les messages entrants comme lus
    await Message.update(
      { isRead: true },
      {
        where: {
          conversationId: id,
          senderId: { [Op.ne]: userId }
        }
      }
    );

    res.json(
      messages.map(m => ({
        ...m.toJSON(),
        isMine: m.senderId === userId
      }))
    );
  } catch (err) {
    console.error("getMessages error:", err);
    res.status(500).json({ error: "Erreur lors du chargement des messages" });
  }
}

/* ============================
   MARQUER COMME LU
============================ */
export async function markAsRead(req, res) {
  try {
    const userId = req.user.id;

    await Message.update(
      { isRead: true },
      {
        where: {
          conversationId: req.params.id,
          senderId: { [Op.ne]: userId }
        }
      }
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Erreur lors de la mise à jour" });
  }
}

/* ============================
   DÉMARRER UNE CONVERSATION
============================ */
export async function startConversation(req, res) {
  try {
    const { listingId, text } = req.body;
    const senderId = req.user.id;

    const listing = await Listing.findByPk(listingId);
    if (!listing) {
      return res.status(404).json({ error: "Annonce introuvable" });
    }

    const ownerId = listing.userId;
    if (ownerId === senderId) {
      return res.status(400).json({ error: "Vous ne pouvez pas vous écrire à vous-même" });
    }

    let conversation = await Conversation.findOne({
      where: {
        listingId,
        [Op.or]: [
          { user1Id: senderId, user2Id: ownerId },
          { user1Id: ownerId, user2Id: senderId }
        ]
      }
    });

    if (!conversation) {
      conversation = await Conversation.create({
        listingId,
        user1Id: senderId,
        user2Id: ownerId,
        lastMessage: text
      });
    }

    await Message.create({
      conversationId: conversation.id,
      senderId,
      text,
      isRead: false
    });

    // 🔔 notification au propriétaire
    await Notification.create({
      userId: ownerId,
      type: "message",
      text: "Vous avez reçu un message concernant votre annonce",
      entityId: conversation.id
    });

    res.json({ conversationId: conversation.id });
  } catch (err) {
    console.error("startConversation error:", err);
    res.status(500).json({ error: "Erreur lors de la création de la conversation" });
  }
}
