import { Router } from "express";
import { authenticate, authorized } from "../auth/auth.middleware";
import { centralVelidator } from "../shared/shared.middleware";
import { assignLeadInput, assignLeadValidator, createLeadInput, createLeadValidator, GetLeadInput, getLeadValidator, UpdateLeadInput, UpdateLeadStatusInput, updateLeadStatusValidator, updateLeadValidator } from "./lead.validator";
import { centralController } from "../shared/shared.controller";
import { assignLeadService, createLeadService, deleteLeadService, readLeadService, readLeadsService, updateLeadService, updateLeadStatusService } from "./lead.service";
import { idInput, idValidator } from "../shared/shared.validator";

const router: Router = Router();

router.use(authenticate("Access"));

router.post("/", 
    authorized(["Admin", "Manager"]),
    centralVelidator<createLeadInput>(createLeadValidator, "body"),
    centralController(createLeadService)
);

router.patch("/:id/assign",
    authorized(["Admin", "Manager"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<assignLeadInput>(assignLeadValidator, "body"),
    centralController<idInput & assignLeadInput>(assignLeadService)
);

router.delete("/:id",
    authorized(["Admin"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralController<idInput>(deleteLeadService)
);

router.patch("/:id/update",
    authorized(["Manager", "BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<UpdateLeadInput>(updateLeadValidator, "body"),
    centralController<idInput & UpdateLeadInput>(updateLeadService)
);

router.patch("/:id/status",
    authorized(["BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<UpdateLeadStatusInput>(updateLeadStatusValidator, "body"),
    centralController<idInput & UpdateLeadStatusInput>(updateLeadStatusService)
);

router.get("/",
    authorized(["Admin", "Manager", "BDE"]),
    centralVelidator<GetLeadInput>(getLeadValidator, "query"),
    centralController(readLeadsService)
);

router.get("/:id",
    authorized(["Admin", "Manager", "BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralController(readLeadService)
);

export default router;

// get / reading the leads based on role
// poatch :id/assign to assgin the lead