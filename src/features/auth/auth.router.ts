import { Router } from "express";
import { centralVelidator } from "../shared/shared.middleware";
import { loginInput, loginValidator } from "./auth.validator";
import { authController } from "./auth.controller";
import { loginService, logoutService, refreshService } from "./auth.service";
import { authenticate } from "./auth.middleware";

const router: Router = Router();

router.post("/login",
    centralVelidator<loginInput>(loginValidator, "body"),
    authController<loginInput>(loginService)
);

router.post("/refresh",
    authenticate("Refresh"),
    authController(refreshService)
);

router.post("/logout",
    authenticate("Access"),
    authController(logoutService)
);

export default router;