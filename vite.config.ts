import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({plugins:[react()],build:{assetsDir:"directory-assets",rollupOptions:{input:{main:"index.html",privacy:"privacy.html"}}},server:{allowedHosts:["terminal.local"]}});


