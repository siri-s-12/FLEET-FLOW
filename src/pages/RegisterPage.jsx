import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, getApiError } from "../lib/api";

const ROLES = [
  "Fleet Manager",
  "Dispatcher",
  "Safety Officer",
  "Finance Analyst",
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [username, setUsername] = useState("");
  const [role, setRole] = useState("");
  const [userId, setUserId] = useState("");
  const [businessKey, setBusinessKey] = useState("");
  const [licenseId, setLicenseId] = useState("");
  const [licenseExpiry, setLicenseExpiry] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [userIdStatus, setUserIdStatus] = useState("idle");
  const [bizKeyStatus, setBizKeyStatus] = useState("idle");
  const [passwordMatch, setPasswordMatch] = useState(null);
  const [submitError, setSubmitError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId.trim()) { setUserIdStatus("idle"); return; }
    setUserIdStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/users/check-userid?userId=${encodeURIComponent(userId.trim())}`);
        setUserIdStatus(res.available ? "available" : "taken");
      } catch {
        setUserIdStatus("error");
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [userId]);

  useEffect(() => {
    if (!businessKey.trim()) { setBizKeyStatus("idle"); return; }
    setBizKeyStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await api.post("/auth/validate-key", { businessKey: businessKey.trim() });
        setBizKeyStatus(res.valid ? "valid" : "invalid");
      } catch {
        setBizKeyStatus("error");
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [businessKey]);

  useEffect(() => {
    if (!confirmPassword) { setPasswordMatch(null); return; }
    setPasswordMatch(password === confirmPassword);
  }, [password, confirmPassword]);

  const isFormValid =
    username.trim() !== "" &&
    role !== "" &&
    userIdStatus === "available" &&
    bizKeyStatus === "valid" &&
    password.length >= 8 &&
    passwordMatch === true &&
    (role !== "Dispatcher" || (licenseId.trim() !== "" && licenseExpiry !== ""));

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!isFormValid) return;
    setSubmitError("");
    setLoading(true);
    try {
      const payload = {
        username: username.trim(),
        userId: userId.trim(),
        role,
        businessKey: businessKey.trim(),
        password,
      };
      if (role === "Dispatcher") {
        payload.licenseId = licenseId.trim();
        payload.licenseExpiry = licenseExpiry;
      }
      const res = await api.post("/auth/register", payload);
      login(res.user, res.token);
      navigate("/dashboard");
    } catch (err) {
      setSubmitError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-8">
      <div className="fixed top-4 left-6">
        <span className="text-green-600 font-bold text-xl">fleet</span>
        <span className="text-gray-800 font-bold text-xl">flow</span>
      </div>
      <div className="card w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Register User</h1>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="form-label">Full Name</label>
            <input
              type="text"
              className="input-field"
              placeholder="Enter your full name"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>

          <div>
            <label className="form-label">Role</label>
            <select
              className="input-field"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="">Select your role</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label">User ID</label>
            <input
              type="text"
              className="input-field"
              placeholder="Choose a unique User ID"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            />
            {userIdStatus === "checking" && (
              <p className="text-gray-400 text-xs mt-1">Checking availability…</p>
            )}
            {userIdStatus === "available" && (
              <p className="success-msg">✓ User ID is available</p>
            )}
            {userIdStatus === "taken" && (
              <p className="error-msg">✗ User ID is already taken</p>
            )}
            {userIdStatus === "error" && (
              <p className="error-msg">Could not check the user ID. Check the API connection.</p>
            )}
          </div>

          <div>
            <label className="form-label">Business Key</label>
            <input
              type="text"
              className="input-field"
              placeholder="Enter your organization business key"
              value={businessKey}
              onChange={(e) => setBusinessKey(e.target.value)}
            />
            {bizKeyStatus === "checking" && (
              <p className="text-gray-400 text-xs mt-1">Validating key…</p>
            )}
            {bizKeyStatus === "valid" && (
              <p className="success-msg">✓ Business key is valid</p>
            )}
            {bizKeyStatus === "invalid" && (
              <p className="error-msg">✗ Invalid business key</p>
            )}
            {bizKeyStatus === "error" && (
              <p className="error-msg">Could not validate the business key. Check the API connection.</p>
            )}
          </div>

          {role === "Dispatcher" && (
            <>
              <div>
                <label className="form-label">License ID</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="Enter your license ID"
                  value={licenseId}
                  onChange={(e) => setLicenseId(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">License Expiry</label>
                <input
                  type="date"
                  className="input-field"
                  min={new Date().toISOString().split("T")[0]}
                  value={licenseExpiry}
                  onChange={(e) => setLicenseExpiry(e.target.value)}
                />
              </div>
            </>
          )}

          <div>
            <label className="form-label">Password</label>
            <input
              type="password"
              className="input-field"
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div>
            <label className="form-label">Confirm Password</label>
            <input
              type="password"
              className="input-field"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            {passwordMatch === false && (
              <p className="error-msg">✗ Passwords do not match</p>
            )}
            {passwordMatch === true && (
              <p className="success-msg">✓ Passwords match</p>
            )}
          </div>

          {submitError && <p className="error-msg">{submitError}</p>}

          <button
            type="submit"
            className={!isFormValid || loading ? "btn-disabled w-full" : "btn-primary w-full"}
            disabled={!isFormValid || loading}
          >
            {loading ? "Registering…" : "Register"}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-4">
          Already a user?{" "}
          <Link to="/login" className="text-green-600 hover:underline font-medium">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
