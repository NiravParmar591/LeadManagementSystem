import express, { Express } from "express";
import { connectDB } from "./config/dbConfig";
import { errorHandler } from "./features/shared/errorHandler";
import cookieParser from "cookie-parser";
import { seedAdmin } from "./features/user/user.seed";
import { envConfig } from "./config/envConfig";
import cors from "cors";
import helmet from "helmet";

import authRoutes from "./features/auth/auth.router";
import usersRoutes from "./features/user/user.routes";
import leadRoutes from "./features/lead/lead.routes";
import leadLogRoutes from "./features/leadlog/leadlog.routes";
import tasksRoutes from "./features/tasks/tasks.routes";
import followUpRoutes from "./features/followup/followup.routes";
import { startTaskCron } from "./features/tasks/tasks.cron";
import { startFollowUpCron } from "./features/followup/followup.cron";

const app: Express = express();

(async (): Promise<void> => {
    await connectDB();
    await seedAdmin();
})();
startTaskCron();
startFollowUpCron();

const allowedOrigins = ["http://localhost:5910", envConfig.FRONTEND_URL];

app.use(helmet());
app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));
app.use(express.json());
app.use(cookieParser());

app.use("/auth", authRoutes);
app.use("/users", usersRoutes);
app.use("/lead", leadRoutes);
app.use("/leadLog", leadLogRoutes);
app.use("/tasks", tasksRoutes);
app.use("/followup", followUpRoutes);

app.use(errorHandler);

export default app;