import express from "express";
import cors from "cors";
import morgan from "morgan";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { config } from "./config/env.js";
import apiRouter from "./routes/index.js";
import { errorHandler } from "./middleware/errorHandler.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicPath = path.resolve(__dirname, "../public");
const avatarsPath = path.resolve(__dirname, "../uploads/avatars");
fs.mkdirSync(avatarsPath, { recursive: true });

const app = express();

// CORS configuration (mendukung localhost dan tunnel publik seperti ngrok)
app.use(
  cors({
    origin: (origin, callback) => {
      // Izinkan request tanpa origin (same-origin, curl, mobile) atau dari domain ngrok/localhost
      callback(null, true);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Logging
if (config.nodeEnv !== "test") {
  app.use(morgan("dev"));
}

// Body parsers
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Serve static built frontend files if available (Production / Docker combined image)
if (fs.existsSync(publicPath)) {
  app.use(
    express.static(publicPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith("index.html")) {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          res.setHeader("Pragma", "no-cache");
          res.setHeader("Expires", "0");
        }
      },
    })
  );
} else {
  // Health Check Endpoint for Dev mode
  app.get("/", (req, res) => {
    res.json({
      status: "online",
      name: "PrediaBeat Clinical Backend API",
      version: "1.0.0",
      standard: "PERKENI 2021 & Kemenkes RI Guidelines",
      timestamp: new Date().toISOString(),
    });
  });
}

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    database: "sqlite (WAL mode)",
    auth: "JWT Bearer active",
    timestamp: new Date().toISOString(),
  });
});

// Serve uploaded avatars safely with strict nosniff header
app.use(
  "/uploads/avatars",
  (req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=86400");
    next();
  },
  express.static(avatarsPath)
);

// Main API Router
app.use("/api", apiRouter);

// SPA fallback for frontend routes in combined image with dynamic Open Graph injection
if (fs.existsSync(publicPath)) {
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();

    const indexPath = path.join(publicPath, "index.html");
    if (fs.existsSync(indexPath)) {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      try {
        const protocol = req.headers["x-forwarded-proto"] || req.protocol || "https";
        const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost:5000";
        const baseUrl = `${protocol}://${host}`;
        let html = fs.readFileSync(indexPath, "utf-8");
        html = html.replace(/content="\/og-image\.png"/g, `content="${baseUrl}/og-image.png"`);
        html = html.replace(/content="https:\/\/prediabeat\.app\/"/g, `content="${baseUrl}${req.path}"`);
        return res.send(html);
      } catch (e) {
        return res.sendFile(indexPath);
      }
    }
    res.sendFile(indexPath);
  });
}

// 404 Handler for API
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
});

// Centralized Error Handler
app.use(errorHandler);

export default app;
