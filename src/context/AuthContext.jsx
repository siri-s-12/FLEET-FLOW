import { createContext, useContext, useEffect, useState } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("fleetflow.user") || "null");
    } catch {
      sessionStorage.removeItem("fleetflow.user");
      sessionStorage.removeItem("fleetflow.token");
      return null;
    }
  });

  useEffect(() => {
    const handleUnauthorized = () => {
      sessionStorage.removeItem("fleetflow.user");
      setUser(null);
    };
    window.addEventListener("fleetflow:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("fleetflow:unauthorized", handleUnauthorized);
  }, []);

  const login = (userData, token) => {
    sessionStorage.setItem("fleetflow.user", JSON.stringify(userData));
    sessionStorage.setItem("fleetflow.token", token);
    setUser(userData);
  };

  const logout = () => {
    sessionStorage.removeItem("fleetflow.user");
    sessionStorage.removeItem("fleetflow.token");
    setUser(null);
  };

  const isLoggedIn = !!user;

  const hasAccess = (allowedRoles) => {
    if (!allowedRoles || allowedRoles.length === 0) return true;
    if (!user) return false;
    return allowedRoles.includes(user.role);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoggedIn, hasAccess, loading: false }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
