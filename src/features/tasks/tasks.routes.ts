import { Router } from "express";
import { authenticate, authorized } from "../auth/auth.middleware";
import { centralVelidator } from "../shared/shared.middleware";
import { createTaskInput, createTaskValidator, readTasksInput, readTasksValidator, updateTaskInput, updateTaskStatusInput, updateTaskStatusValidator, updateTaskValidator } from "./tasks.validator";
import { centralController } from "../shared/shared.controller";
import { createTaskService, deleteTaskService, readLeadTasksService, readTabTasksService, updateTaskService, updateTaskStatusService } from "./tasks.service";
import { idInput, idValidator } from "../shared/shared.validator";

const router: Router = Router();

router.use(authenticate("Access"));

router.post("/",
    authorized(["Admin", "Manager"]),
    centralVelidator<createTaskInput>(createTaskValidator, "body"),
    centralController<createTaskInput>(createTaskService, 201)
);

// add sort in the readTasksValidator
router.get("/:id",
    authorized(["Admin", "Manager", "BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<readTasksInput>(readTasksValidator, "query"),
    centralController<idInput & readTasksInput>(readLeadTasksService)
);

// have to add the get route to read a tasks based on users - means a user's tab task list
router.get("/",
    authorized(["Admin", "BDE", "Manager"]),
    centralVelidator<readTasksInput>(readTasksValidator, "query"),
    centralController<readTasksInput>(readTabTasksService)
);

router.patch("/:id/status",
    authorized(["BDE"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<updateTaskStatusInput>(updateTaskStatusValidator, "body"),
    centralController<idInput & updateTaskStatusInput>(updateTaskStatusService)
);

router.patch("/:id/update", 
    authorized(["Admin", "Manager"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralVelidator<updateTaskInput>(updateTaskValidator, "body"),
    centralController<idInput & updateTaskInput>(updateTaskService)
);

router.delete("/:id/delete", 
    authorized(["Admin", "Manager"]),
    centralVelidator<idInput>(idValidator, "params"),
    centralController<idInput>(deleteTaskService)
);

export default router;