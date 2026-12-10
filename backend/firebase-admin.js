const admin = require("firebase-admin");
const fs = require("node:fs");
const path = require("node:path");
require("dotenv").config();

if (admin.apps.length === 0) {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  const serviceAccount = serviceAccountPath
    ? JSON.parse(fs.readFileSync(path.resolve(__dirname, serviceAccountPath), "utf8"))
    : null;
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || serviceAccount?.project_id;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (serviceAccount) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      ...(projectId ? { projectId } : {}),
    });
    console.log("Firebase Admin initialized with service account file");
  } else if (clientEmail && privateKey && projectId) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, "\n"),
      }),
    });
    console.log("✅ Firebase Admin initialized with environment variables");
  } else if (clientEmail || privateKey || projectId) {
    if (clientEmail || privateKey) {
      throw new Error("Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY together");
    }
    admin.initializeApp({ projectId });
    console.log("Firebase Admin initialized with Application Default Credentials");
  } else {
    admin.initializeApp({});
    console.log("Firebase Admin initialized with Application Default Credentials");
  }
}

const db = admin.firestore();
module.exports = { db, admin };
