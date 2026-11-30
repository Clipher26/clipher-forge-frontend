/// <reference types="vite/client" />

import axios from "axios";
import { getAccessToken } from "./supabase";

const api = axios.create({
  baseURL: import.meta.env.MODE === "development" ? "" : import.meta.env.VITE_API_URL || "https://api.clipherforgeexchange.com",
  timeout: 20000,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response) {
      error.message = error.code === "ECONNABORTED"
        ? "The server took too long to respond. Please try again."
        : "Unable to reach the server. Check your connection and try again.";
    }
    return Promise.reject(error);
  },
);

api.interceptors.request.use(async (config) => {
  if (!(config.headers as any)?.Authorization) {
    const token = await getAccessToken();
    if (token) {
      if (!config.headers) {
        config.headers = {} as any;
      }
      (config.headers as any).Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export default api;
