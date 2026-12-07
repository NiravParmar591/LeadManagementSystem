import { Router } from "express";
import { authenticate, authorized } from "../auth/auth.middleware";
import { centralVelidator } from "../shared/shared.middleware";
import { createBdeLogInput, createBdeLogValidator } from "./leadlog.validator";
import { idInput, idValidator } from "../shared/shared.validator";
import { centralController } from "../shared/shared.controller";
import { createBdeLogService } from "./leadlog.service";

const router: Router = Router();

router.use(authenticate("Access"));

router.post("/:id", 
    authorized(["BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<createBdeLogInput>(createBdeLogValidator, "body"),
    centralController<idInput & createBdeLogInput>(createBdeLogService)
);

export default router;