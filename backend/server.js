const express = require("express");
const cors = require("cors");
require("dotenv").config();

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const resourceRoutes = require("./routes/resources").router;

const app = express();

const allowedOrigins = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : ['http://localhost:5173', 'http://localhost:5174', 'http://127.0.0.1:5173', 'http://127.0.0.1:5174'];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const error = new Error("Origin not allowed by CORS");
    error.status = 403;
    return callback(error);
  },
  credentials: true
}));

app.use(express.json({ limit: "1mb" }));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'FleetFlow API',
    timestamp: new Date().toISOString()
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api", resourceRoutes);

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body contains invalid JSON" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body exceeds the 1 MB limit" });
  }
  if (err.status === 403) {
    return res.status(403).json({ error: err.message });
  }

  console.error("API request failed:", err.message);
  return res.status(503).json({ error: "The request could not be completed. Check the server database configuration." });
});

const PORT = Number(process.env.PORT) || 5000;
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith("replace-this")) {
  console.error("JWT_SECRET must be set to a unique random value of at least 32 characters.");
  process.exit(1);
}

const server = app.listen(PORT, () => {
  console.log(`\n🚀 FleetFlow backend running on port ${PORT}`);
  console.log(`📍 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
  if (!process.env.FIREBASE_CLIENT_EMAIL || !process.env.FIREBASE_PRIVATE_KEY) {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_PATH && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      console.warn("⚠️  No explicit Firebase credentials configured; database operations require Application Default Credentials.");
    }
  }
  console.log("");
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Set PORT in backend/.env to an available port.`);
  } else {
    console.error("Backend server failed to start:", error.message);
  }
  process.exitCode = 1;
});
