import { createContext, useContext, useState } from "react";
import apiClient from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    localStorage.getItem("escrow_token"),
  );
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("escrow_user");
    return saved ? JSON.parse(saved) : null;
  });

  const persistSession = (authToken, authUser) => {
    if (authToken) {
      localStorage.setItem("escrow_token", authToken);
      setToken(authToken);
    }
    if (authUser) {
      localStorage.setItem("escrow_user", JSON.stringify(authUser));
      setUser(authUser);
    }
  };

  const login = async (credentials) => {
    const { data } = await apiClient.post("/auth/login", credentials);
    persistSession(data.token, data.user ?? null);
    return data;
  };

  const register = async (payload) => {
    const { data } = await apiClient.post("/auth/register", payload);
    if (data.token) {
      persistSession(data.token, data.user ?? null);
    }
    return data;
  };

  const logout = () => {
    localStorage.removeItem("escrow_token");
    localStorage.removeItem("escrow_user");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
