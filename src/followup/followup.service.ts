import { Lead } from "../lead/lead.model";
import { createHttpError, ServiceContext } from "../shared/shared";
import { idInput } from "../shared/shared.validator";
import { CreateFollowUpInput } from "./followup.validator";

const createFollowUpService = async ({ input: { id, scheduledAt, note }, user }: ServiceContext<idInput & CreateFollowUpInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const lead = await Lead.findById(id);
    if (!lead) throw createHttpError("Lead not found", 404);

    if (user.role !== "BDE") throw createHttpError("A follow up is only creatd by BDE", 403);
    if (String(lead.bdeId) !== String(user._id)) throw createHttpError("This is not your lead", 403);
};