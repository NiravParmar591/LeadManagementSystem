import { Router } from "express";
import { centralVelidator } from "../shared/shared.middleware";
import { createUserInput, createUserValidator, deleteUserInput, deleteUserValidator, filterGetUserAdminInput, filterGetUserAdminValidator, managerIdInput, managerIdValidator, updateProfileInput, updateProfileValidator, updateUserInput, updateUserValidator } from "./user.validator";
import { authenticate, authorized } from "../auth/auth.middleware";
import { centralController } from "../shared/shared.controller";
import { assignManagerService, createUserService, dashbordService, deleteUserService, getProfileService, getUserService, getUsersService, updateProfileService, updateUserService } from "./user.service";
import { idInput, idValidator } from "../shared/shared.validator";

const router: Router = Router();

router.use(authenticate("Access"));

// Admin
router.post("/create",
    authorized(["Admin"]),
    centralVelidator<createUserInput>(createUserValidator, "body"),
    centralController<createUserInput>(createUserService, 201)
);

router.get("/",
    authorized(["Admin", "Manager"]),
    centralVelidator<filterGetUserAdminInput>(filterGetUserAdminValidator, "query"),
    centralController<filterGetUserAdminInput>(getUsersService)
);

// other users - Manager and BDE
router.get("/profile",
    authorized(["Admin", "Manager", "BDE"]),
    centralController(getProfileService)
);

router.get("/dashboard",
    authorized(["Admin", "Manager", "BDE"]),
    centralController(dashbordService)
);

router.get("/:id",
    authorized(["Admin", "Manager"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralController<idInput>(getUserService)
);

router.patch("/updateProfile", 
    authorized(["Admin", "Manager", "BDE"]),
    centralVelidator<updateProfileInput>(updateProfileValidator, "body"),
    centralController<updateProfileInput>(updateProfileService)
);

router.patch("/:id",
    authorized(["Admin", "Manager"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<updateUserInput>(updateUserValidator, "body"),
    centralController<idInput & updateUserInput>(updateUserService)
);

// first check the BDE have any other place active lead under another manger - completed
router.patch("/:id/assignManager",
    authorized(["Admin"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<managerIdInput>(managerIdValidator, "body"),
    centralController<idInput & managerIdInput>(assignManagerService)
);

router.delete("/:id/delete",
    authorized(["Admin"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<deleteUserInput>(deleteUserValidator, "body"),
    centralController<idInput & deleteUserInput>(deleteUserService)
);

export default router;

// on delete
// BDE - leads reassing to another BDEs under same manager
// manager - BDEs under that manager can assign to another manager 