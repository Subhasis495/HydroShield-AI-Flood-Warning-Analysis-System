import { createContext, useState, useEffect } from "react";
import axios from "axios";
import toast from "react-hot-toast";

const rawBase =
  import.meta.env.VITE_BACKEND_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5000";
const backendUrl = rawBase.replace(/\/api\/?$/, "");

const authAxios = axios.create({
  baseURL: backendUrl,
  timeout: 12000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const setSessionToken = (newToken) => {
    if (newToken) {
      authAxios.defaults.headers.common["Authorization"] = `Bearer ${newToken}`;
      authAxios.defaults.headers.common["token"] = newToken;
      localStorage.setItem("token", newToken);
      setToken(newToken);
    } else {
      delete authAxios.defaults.headers.common["Authorization"];
      delete authAxios.defaults.headers.common["token"];
      localStorage.removeItem("token");
      setToken(null);
    }
  };

  const checkAuth = async (activeToken) => {
    const t = activeToken || localStorage.getItem("token");
    if (!t) {
      setAuthLoading(false);
      return;
    }
    try {
      setSessionToken(t);
      const { data } = await authAxios.get("/api/auth/me");
      if (data.success && data.user) {
        setAuthUser(data.user);
      } else {
        setSessionToken(null);
        setAuthUser(null);
      }
    } catch (error) {
      if (error.response?.status === 401) {
        // Attempt silent refresh using HttpOnly cookie
        try {
          const refreshRes = await authAxios.post("/api/auth/refresh");
          if (refreshRes.data?.success && refreshRes.data?.token) {
            setSessionToken(refreshRes.data.token);
            setAuthUser(refreshRes.data.userData);
            return;
          }
        } catch {
          // Refresh failed
        }
      }
      setSessionToken(null);
      setAuthUser(null);
    } finally {
      setAuthLoading(false);
    }
  };

  const finalizeLogin = (data) => {
    setSessionToken(data.token);
    setAuthUser(data.userData);
    toast.success(data.message || "Welcome to HydroShield AI!");
  };

  const login = async (credentials) => {
    try {
      const { data } = await authAxios.post("/api/auth/login", credentials);
      if (data.success) {
        finalizeLogin(data);
      } else {
        toast.error(data.message || "Login failed");
      }
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || error.message;
      toast.error(msg);
      return error.response?.data || { success: false, message: msg };
    }
  };

  const signup = async (credentials) => {
    try {
      const { data } = await authAxios.post("/api/auth/register", credentials);
      if (data.success) {
        toast.success(data.message || "Verification code sent to your email.");
      } else {
        toast.error(data.message || "Signup failed");
      }
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || error.message;
      toast.error(msg);
      return error.response?.data || { success: false, message: msg };
    }
  };

  const verifySignupOtp = async ({ email, otp }) => {
    try {
      const { data } = await authAxios.post("/api/auth/verify-signup-otp", {
        email,
        otp,
      });
      if (data.success) {
        finalizeLogin(data);
      } else {
        toast.error(data.message || "Verification failed");
      }
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || error.message;
      toast.error(msg);
      return error.response?.data || { success: false, message: msg };
    }
  };

  const resendSignupOtp = async (email) => {
    try {
      const { data } = await authAxios.post("/api/auth/resend-signup-otp", {
        email,
      });
      if (data.success) {
        toast.success(data.message || "New verification code sent.");
      } else {
        toast.error(data.message || "Could not resend code");
      }
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || error.message;
      toast.error(msg);
      return error.response?.data || { success: false, message: msg };
    }
  };

  const logout = async () => {
    try {
      await authAxios.post("/api/auth/logout");
    } catch {
      // Proceed with local logout even if network call fails
    }
    setSessionToken(null);
    setAuthUser(null);
    toast.success("Logged out successfully");
  };

  const fetchProfile = async () => {
    try {
      const { data } = await authAxios.get("/api/users/profile");
      if (data.success && data.user) {
        setAuthUser(data.user);
      }
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || error.message;
      return { success: false, message: msg };
    }
  };

  const updateProfile = async (body) => {
    try {
      const { data } = await authAxios.put("/api/users/profile", body, {
        timeout: 30000,
      });
      if (data.success && data.user) {
        setAuthUser(data.user);
        toast.success(data.message || "Profile updated successfully");
      } else {
        toast.error(data.message || "Failed to update profile");
      }
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || error.message;
      toast.error(msg);
      return { success: false, message: msg };
    }
  };

  const changePassword = async ({ currentPassword, newPassword }) => {
    try {
      const { data } = await authAxios.patch("/api/users/change-password", {
        currentPassword,
        newPassword,
      });
      if (data.success) {
        toast.success(data.message || "Password changed successfully");
      } else {
        toast.error(data.message || "Failed to change password");
      }
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || error.message;
      toast.error(msg);
      return error.response?.data || { success: false, message: msg };
    }
  };

  const deleteProfile = async () => {
    try {
      const { data } = await authAxios.delete("/api/users/profile");
      if (data.success) {
        setSessionToken(null);
        setAuthUser(null);
        toast.success("Account deleted successfully");
        return { success: true };
      } else {
        toast.error(data.message);
        return { success: false };
      }
    } catch (error) {
      const msg = error.response?.data?.message || error.message;
      toast.error(msg);
      return { success: false };
    }
  };

  useEffect(() => {
    checkAuth(token);
  }, []);

  const value = {
    authUser,
    token,
    authLoading,
    login,
    signup,
    verifySignupOtp,
    resendSignupOtp,
    logout,
    fetchProfile,
    updateProfile,
    changePassword,
    deleteProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
