import express, { Express } from "express";
import { connectDB } from "./config/dbConfig";
import { errorHandler } from "./shared/errorHandler";
import cookieParser from "cookie-parser";
import { seedAdmin } from "./user/user.seed";

import authRoutes from "./auth/auth.router";
import usersRoutes from "./user/user.routes";
import leadRoutes from "./lead/lead.routes";
import leadLogRoutes from "./leadlog/leadlog.routes";

const app: Express = express();

(async (): Promise<void> => {
    await connectDB();
    await seedAdmin();
})();

app.use(express.json());
app.use(cookieParser());

app.use("/auth", authRoutes);
app.use("/users", usersRoutes);
app.use("/lead", leadRoutes);
app.use("/leadLog", leadLogRoutes);

app.use(errorHandler);

export default app;