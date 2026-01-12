import db from "../Models/index.js";

const { Settings } = db;

export default async function maintenanceMiddleware(req, res, next) {
  try {
    const settings = await Settings.findOne();


    if (!settings) return next();


    if (!settings.maintenance) return next();


    if (req.user?.role === "admin") return next();

    return res.status(503).json({
      error: "Le site se trouve en maintenance technique"
    });
  } catch (err) {
    console.error("MAINTENANCE MIDDLEWARE ERROR:", err);
    next(); 
  }
}
