const jwt = require("jsonwebtoken");

function authenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET);
    if (!claims.sub || !claims.businessKey || !claims.role) {
      return res.status(401).json({ error: "Invalid authentication token" });
    }

    req.user = {
      userId: claims.sub,
      businessKey: claims.businessKey,
      role: claims.role,
      username: claims.username,
      licenseId: claims.licenseId || "",
      licenseExpiry: claims.licenseExpiry || "",
    };
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired authentication token" });
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "You do not have permission to perform this action" });
    }
    return next();
  };
}

module.exports = { authenticate, requireRoles };
