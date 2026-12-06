import axios from "axios";

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

export const axiosBaseQuery = () => async (args, { signal }) => {
  const config = typeof args === "string" ? { url: args } : args || {};
  const { url, method = "GET", data, params } = config;
  try {
    const response = await client.request({ url, method, data, params, signal });
    return { data: response.data };
  } catch (error) {
    return {
      error: {
        status: error.response?.status || "FETCH_ERROR",
        data: error.response?.data || { message: error.message || "Network request failed." },
      },
    };
  }
};
