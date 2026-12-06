import app from "./src/app";
import { envConfig } from "./src/config/envConfig";

app.listen(envConfig.PORT, () => {
    console.log(`your site listen on http://localhost:${envConfig.PORT}`);
});