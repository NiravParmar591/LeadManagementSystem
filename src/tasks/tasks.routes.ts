import { Router } from "express";
import { authenticate, authorized } from "../auth/auth.middleware";
import { centralVelidator } from "../shared/shared.middleware";
import { createTaskInput, createTaskValidator } from "./tasks.validator";

const router: Router = Router();

router.use(authenticate);

router.post("/",
    authorized(["Admin", "Manager"]),
    centralVelidator<createTaskInput>(createTaskValidator, "body"),

);

export default router;