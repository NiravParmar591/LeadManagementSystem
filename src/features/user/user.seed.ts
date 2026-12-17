import { envConfig } from "../../config/envConfig";
import User from "./user.model";

export const seedAdmin = async () => {
    const existAdmin = await User.findOne({ username: envConfig.ADMIN_USERNAME, email: envConfig.ADMIN_EMAIL });
    if (existAdmin) {
        console.log("Admin already seeded");
        return;
    }

    const admin = new User({ username: envConfig.ADMIN_USERNAME, phone: envConfig.ADMIN_PHONE, email: envConfig.ADMIN_EMAIL, password: envConfig.ADMIN_PASSWORD, role: "Admin" });
    await admin.save();
    console.log("Admin seeded successfully");
};