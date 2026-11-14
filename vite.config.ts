import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({plugins:[react()],build:{manifest:true,assetsDir:"directory-assets",rollupOptions:{input:{main:"index.html",privacy:"privacy.html",seoLead:"src/seo-lead.tsx"}}},server:{allowedHosts:["terminal.local"]}});


