/// <reference types="vite/client" />

import axios from "axios";
import { getAccessToken } from "./supabase";

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "" });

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
