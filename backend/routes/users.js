const express = require("express");
const router = express.Router();
const { db } = require("../firebase-admin");

// GET /api/users/check-userid?userId=xxx
router.get("/check-userid", async (req, res) => {
  const userId = typeof req.query.userId === "string" ? req.query.userId.trim() : "";
  if (!userId || userId.length > 64 || !/^[a-zA-Z0-9._-]+$/.test(userId)) {
    return res.status(400).json({ error: "A valid user ID is required" });
  }

  try {
    const snapshot = await db.collection("users").where("userId", "==", userId).limit(1).get();
    res.json({ available: snapshot.empty });
  } catch (err) {
    console.error("User ID availability check failed:", err.message);
    res.status(503).json({ error: "Unable to check user ID availability" });
  }
});

module.exports = router;
