const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { db } = require("../firebase-admin");

const router = express.Router();
const ROLES = ["Fleet Manager", "Dispatcher", "Safety Officer", "Finance Analyst"];
const MIN_PASSWORD_LENGTH = 8;

function businessKeys() {
  return (process.env.VALID_BUSINESS_KEYS || "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);
}

function createToken(user) {
  return jwt.sign(
    {
      sub: user.userId,
      username: user.username,
      role: user.role,
      businessKey: user.businessKey,
      licenseId: user.licenseId || "",
      licenseExpiry: user.licenseExpiry || "",
    },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );
}

function publicUser(user) {
  return {
    userId: user.userId,
    username: user.username,
    role: user.role,
    businessKey: user.businessKey,
    licenseId: user.licenseId || "",
    licenseExpiry: user.licenseExpiry || "",
  };
}

router.post("/validate-key", (req, res) => {
  const businessKey = typeof req.body?.businessKey === "string" ? req.body.businessKey.trim() : "";
  return res.json({ valid: Boolean(businessKey) && businessKeys().includes(businessKey) });
});

router.post("/register", async (req, res, next) => {
  const { username, userId, role, businessKey, password, licenseId, licenseExpiry } = req.body || {};
  const values = [username, userId, role, businessKey, password];

  if (values.some((value) => typeof value !== "string" || !value.trim())) {
    return res.status(400).json({ error: "Name, user ID, role, business key and password are required" });
  }
  if (username.trim().length > 100 || userId.trim().length > 64) {
    return res.status(400).json({ error: "Name or user ID is too long" });
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(userId.trim())) {
    return res.status(400).json({ error: "User ID may contain only letters, numbers, dots, underscores and hyphens" });
  }
  if (!ROLES.includes(role)) {
    return res.status(400).json({ error: "Select a valid role" });
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
  }
  if (!businessKeys().includes(businessKey.trim())) {
    return res.status(400).json({ error: "Invalid business key" });
  }
  if (role === "Dispatcher" && (!licenseId?.trim() || !licenseExpiry)) {
    return res.status(400).json({ error: "Dispatcher license ID and expiry date are required" });
  }

  try {
    const existing = await db.collection("users").where("userId", "==", userId.trim()).limit(1).get();
    if (!existing.empty) {
      return res.status(409).json({ error: "User ID is already in use" });
    }

    const user = {
      username: username.trim(),
      userId: userId.trim(),
      role,
      businessKey: businessKey.trim(),
      passwordHash: await bcrypt.hash(password, 10),
      createdAt: new Date().toISOString(),
    };
    if (role === "Dispatcher") {
      user.licenseId = licenseId.trim();
      user.licenseExpiry = licenseExpiry;
    }

    await db.collection("users").add(user);
    return res.status(201).json({ success: true, user: publicUser(user), token: createToken(user) });
  } catch (error) {
    return next(error);
  }
});

router.post("/login", async (req, res, next) => {
  const { userId, password, role } = req.body || {};
  if (typeof userId !== "string" || !userId.trim() || typeof password !== "string" || !password || !ROLES.includes(role)) {
    return res.status(400).json({ error: "User ID, password and a valid role are required" });
  }

  try {
    const snapshot = await db.collection("users").where("userId", "==", userId.trim()).limit(1).get();
    if (snapshot.empty) {
      return res.status(401).json({ error: "Invalid user ID, password or role" });
    }

    const storedUser = snapshot.docs[0].data();
    const passwordMatches = storedUser.passwordHash
      ? await bcrypt.compare(password, storedUser.passwordHash)
      : false;
    if (!passwordMatches || storedUser.role !== role) {
      return res.status(401).json({ error: "Invalid user ID, password or role" });
    }

    return res.json({
      success: true,
      user: publicUser(storedUser),
      token: createToken(storedUser),
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
