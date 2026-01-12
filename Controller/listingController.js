import db from "../Models/index.js";
import cloudinary from "../Config/cloudinary.js"; 
import { Op } from "sequelize";
import { createNotification } from "./NotificationController.js";

const { Listing, User } = db;

// ✅ CRÉATION D'ANNONCE
export async function createListing(req, res) {
  try {
    Object.keys(req.body).forEach(key => {
      if (req.body[key] === "") {
        req.body[key] = null; // ← PostgreSQL accepte null mais pas ""
      }
    });

    const {
      brand, model, year, price, mileage,
      engineVolume, power, fuelType,
      gearbox, drive, color,
      condition, description, vin
    } = req.body;

    let imageUrl = null;

    if (req.file) {
      const base64 = req.file.buffer.toString("base64");
      const dataURI = `data:${req.file.mimetype};base64,${base64}`;

      const result = await cloudinary.uploader.upload(dataURI, {
        folder: "car-portal"
      });
      imageUrl = result.secure_url;
    }

    const listing = await Listing.create({
      brand,
      model,
      year,
      price,
      mileage,
      engineVolume,
      power,
      fuelType,
      gearbox,
      drive,
      color,
      condition,
      description,
      vin,
      image: imageUrl,
      userId: req.user.id
    });

    await createNotification(
      req.user.id,
      `Votre annonce ${brand} ${model} a été créée et envoyée en modération`
    );

    res.json(listing);

  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors de la création de l'annonce" });
  }
}

// ✅ LISTE DES ANNONCES
export async function getListings(req, res) {
  try {
    const {
      page = 1,
      limit = 10,
      brand,
      model,
      condition,
      minPrice,
      maxPrice,
      minMileage,
      maxMileage
    } = req.query;

    const where = {};

    if (brand && brand.trim() !== "") {
      where.brand = { [Op.iLike]: `%${brand}%` };
    }

    if (model && model.trim() !== "") {
      where.model = { [Op.iLike]: `%${model}%` };
    }

    if (condition && condition.trim() !== "") {
      where.condition = condition;
    }

    const priceMin = Number(minPrice);
    const priceMax = Number(maxPrice);

    if (!Number.isNaN(priceMin) || !Number.isNaN(priceMax)) {
      where.price = {};
      if (!Number.isNaN(priceMin)) where.price[Op.gte] = priceMin;
      if (!Number.isNaN(priceMax)) where.price[Op.lte] = priceMax;
    }

    // 🚗 KILOMÉTRAGE
    const mileageMin = Number(minMileage);
    const mileageMax = Number(maxMileage);

    if (!Number.isNaN(mileageMin) || !Number.isNaN(mileageMax)) {
      where.mileage = {};
      if (!Number.isNaN(mileageMin)) where.mileage[Op.gte] = mileageMin;
      if (!Number.isNaN(mileageMax)) where.mileage[Op.lte] = mileageMax;
    }

    const offset = (page - 1) * limit;

    const { rows, count } = await Listing.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit: Number(limit),
      offset
    });

    res.json({
      items: rows,
      total: count,
      page: Number(page),
      pages: Math.ceil(count / limit)
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors de la récupération des annonces" });
  }
}

// ✅ SUPPRESSION
export async function deleteListing(req, res) {
  try {
    await Listing.destroy({ where: { id: req.params.id } });
    res.json({ message: "Annonce supprimée" });
  } catch (e) {
    res.status(500).json({ error: "Erreur lors de la suppression" });
  }
}

/* ========= PARTIE ADMIN ========= */

// 1) Toutes les annonces (tous statuts)
export async function adminGetListings(req, res) {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const where = {};

    if (status) where.status = status;

    if (search) {
      where[Op.or] = [
        { brand: { [Op.iLike]: `%${search}%` } },
        { model: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const offset = (page - 1) * limit;

    const { rows, count } = await Listing.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit: +limit,
      offset: +offset,
      include: [{ model: User, attributes: ["id", "name", "email"] }]
    });

    res.json({
      items: rows,
      total: count,
      page: +page,
      pages: Math.ceil(count / limit)
    });

  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur adminGetListings" });
  }
}

// 2) Mise à jour du statut
export async function adminUpdateStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["pending", "approved", "rejected"].includes(status)) {
      return res.status(400).json({ error: "Statut invalide" });
    }

    await Listing.update(
      {
        status,
        isActive: status === "approved"
      },
      { where: { id } }
    );

    const updated = await Listing.findByPk(id);

    let text = "";

    if (status === "approved") {
      text = `Votre annonce "${updated.brand} ${updated.model}" a été approuvée !`;
    }

    if (status === "rejected") {
      text = `Votre annonce "${updated.brand} ${updated.model}" a été rejetée par l'administrateur.`;
    }

    await createNotification(updated.userId, text);

    res.json(updated);

  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors du changement de statut" });
  }
}

// 3) Édition partielle (admin)
export async function adminUpdateListing(req, res) {
  try {
    const { id } = req.params;
    const data = { ...req.body };

    if (req.file) {
      const base64 = req.file.buffer.toString("base64");
      const dataURI = `data:${req.file.mimetype};base64,${base64}`;

      const uploaded = await cloudinary.uploader.upload(dataURI, {
        folder: "car-portal"
      });

      data.image = uploaded.secure_url;
    }

    await Listing.update(data, { where: { id } });

    const updated = await Listing.findByPk(id);
    res.json(updated);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors de la modification de l'annonce" });
  }
}

// 4) Création par l'admin
export async function createByAdmin(req, res) {
  try {
    const {
      brand,
      model,
      year,
      price,
      mileage,
      engineVolume,
      power,
      fuelType,
      gearbox,
      drive,
      color,
      condition,
      description,
      vin,
      userId
    } = req.body;

    if (!brand || !model || !price) {
      return res.status(400).json({ error: "Veuillez remplir les champs obligatoires" });
    }

    let imageUrl = null;

    if (req.file) {
      const base64 = req.file.buffer.toString("base64");
      const dataURI = `data:${req.file.mimetype};base64,${base64}`;

      const upload = await cloudinary.uploader.upload(dataURI, {
        folder: "car-portal"
      });

      imageUrl = upload.secure_url;
    }

    const listing = await Listing.create({
      brand,
      model,
      year,
      price,
      mileage,
      engineVolume,
      power,
      fuelType,
      gearbox,
      drive,
      color,
      condition,
      description,
      vin,
      image: imageUrl,
      userId: userId || req.user.id,
      status: "approved",
      isActive: true
    });

    res.json(listing);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la création de l'annonce" });
  }
}

// 5) Obtenir une annonce
export async function getOneListing(req, res) {
  try {
    const listing = await Listing.findByPk(req.params.id, {
      include: [{ model: User, attributes: ["id", "name"] }]
    });

    if (!listing) {
      return res.status(404).json({ error: "Annonce introuvable" });
    }

    res.json(listing);
  } catch (e) {
    res.status(500).json({ error: "Erreur lors du chargement" });
  }
}

// ✅ CRÉATION EN MASSE (ADMIN)
export async function bulkCreateListings(req, res) {
  try {
    const { listings } = req.body;

    if (!Array.isArray(listings) || listings.length === 0) {
      return res.status(400).json({ error: "Veuillez fournir un tableau d'annonces" });
    }

    const prepared = listings.map(item => ({
      ...item,
      userId: req.user.id,
      status: "approved",
      isActive: true
    }));

    const result = await Listing.bulkCreate(prepared);

    res.json({
      message: `✅ ${result.length} annonces ont été importées`,
      items: result
    });

  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur lors de l'importation en masse" });
  }
}
