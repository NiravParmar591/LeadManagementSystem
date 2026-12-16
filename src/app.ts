import express, { Express } from "express";
import { connectDB } from "./config/dbConfig";
import { errorHandler } from "./shared/errorHandler";
import cookieParser from "cookie-parser";
import { seedAdmin } from "./user/user.seed";
import { envConfig } from "./config/envConfig";
import cors from "cors";

import authRoutes from "./auth/auth.router";
import usersRoutes from "./user/user.routes";
import leadRoutes from "./lead/lead.routes";
import leadLogRoutes from "./leadlog/leadlog.routes";
import tasksRoutes from "./tasks/tasks.routes";
import followUpRoutes from "./followup/followup.routes";
import { startTaskCron } from "./tasks/tasks.cron";
import { startFollowUpCron } from "./followup/followup.cron";

const app: Express = express();

(async (): Promise<void> => {
    await connectDB();
    await seedAdmin();
})();
startTaskCron();
startFollowUpCron();

const allowedOrigins = ["http://localhost:5910", envConfig.FRONTEND_URL];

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