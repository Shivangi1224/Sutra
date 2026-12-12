import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
const apiProxy = {
    "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
    },
};
export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
            "@contracts": path.resolve(__dirname, "../docs"),
        },
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    "react-vendor": ["react", "react-dom", "react-router-dom"],
                    "motion-vendor": ["motion"],
                    "landing-scroll": ["lenis", "gsap", "@gsap/react"],
                },
            },
        },
    },
    server: {
        port: 3000,
        host: "127.0.0.1",
        proxy: apiProxy,
    },
    preview: {
        port: 3000,
        host: "127.0.0.1",
        proxy: apiProxy,
    },
});
