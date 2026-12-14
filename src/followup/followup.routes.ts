import { Router } from "express";
import { authenticate, authorized } from "../auth/auth.middleware";
import { centralVelidator } from "../shared/shared.middleware";
import { idInput, idValidator } from "../shared/shared.validator";
import { createFollowUpInput, createFollowUpValidator, getFollowUpsInput, getFollowUpsValidator, updateFollowUpStatusInput, updateFollowUpStatusValidator } from "./followup.validator";
import { centralController } from "../shared/shared.controller";
import { createFollowUpService, readFollowUpsService, readTabFollowUpsService, updateFollowUpStatusService } from "./followup.service";

const router: Router = Router();

router.use(authenticate("Access"));

router.post("/lead/:id", 
    authorized(["BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<createFollowUpInput>(createFollowUpValidator, "body"),
    centralController<idInput & createFollowUpInput>(createFollowUpService, 201)
);

router.get("/lead/:id", 
    authorized(["Admin", "BDE", "Manager"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<getFollowUpsInput>(getFollowUpsValidator, "query"),
    centralController<idInput & getFollowUpsInput>(readFollowUpsService)
);

router.get("/", 
    authorized(["Admin", "BDE", "Manager"]),
    centralVelidator<getFollowUpsInput>(getFollowUpsValidator, "query"),
    centralController<getFollowUpsInput>(readTabFollowUpsService)
);

router.patch("/:id", 
    authorized(["BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<updateFollowUpStatusInput>(updateFollowUpStatusValidator, "body"),
    centralController<idInput & updateFollowUpStatusInput>(updateFollowUpStatusService)
);

export default router;