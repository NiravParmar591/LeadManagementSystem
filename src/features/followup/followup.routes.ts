import { Router } from "express";
import { authenticate, authorized } from "../auth/auth.middleware";
import { centralVelidator } from "../shared/shared.middleware";
import { idInput, idValidator } from "../shared/shared.validator";
import { createFollowUpInput, createFollowUpValidator, getFollowUpsInput, getFollowUpsValidator, resheduleFollowUpInput, resheduleFollowUpValidator, updateFollowUpInput, updateFollowUpStatusInput, updateFollowUpStatusValidator, updateFollowUpValidator } from "./followup.validator";
import { centralController } from "../shared/shared.controller";
import { createFollowUpService, readFollowUpsService, readTabFollowUpsService, rescheduleFollowUpService, updateFollowUpService, updateFollowUpStatusService } from "./followup.service";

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

router.patch("/:id/status", 
    authorized(["BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<updateFollowUpStatusInput>(updateFollowUpStatusValidator, "body"),
    centralController<idInput & updateFollowUpStatusInput>(updateFollowUpStatusService)
);

router.patch("/:id/update", 
    authorized(["BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<updateFollowUpInput>(updateFollowUpValidator, "body"),
    centralController<idInput & updateFollowUpInput>(updateFollowUpService)
);

router.patch("/:id/reschedule", 
    authorized(["BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<resheduleFollowUpInput>(resheduleFollowUpValidator, "body"),
    centralController<idInput & resheduleFollowUpInput>(rescheduleFollowUpService)
);

export default router;

// add title in followup module
// reshedule conditions
// 1. status = pending & overdue = true = able to reshedule
// 2. status = pending & overdue = false = able to reshedule
// 3. able to reshedule after 24 hours of creation - cancelled

// update title and note route with integration of resheduling
// log - create, status-change, update - title & note, reshdule