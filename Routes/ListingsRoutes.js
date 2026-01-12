import { Router } from "express";
import * as controller from "../Controller/listingController.js";
import { auth, adminOnly } from "../Middleware/authMiddleware.js";
import { uploa} from "../Middleware/Uploa.js";

const router = Router();


router.post("/", auth, uploa.single("image"), controller.createListing);


router.get("/", controller.getListings);

router.post("/admin", auth, adminOnly, uploa.single("image"), controller.createByAdmin);


router.delete("/:id", auth, adminOnly, controller.deleteListing);

router.get("/:id", controller.getOneListing);


export default router;