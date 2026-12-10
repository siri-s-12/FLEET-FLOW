import axios from "axios";

const client = axios.create({ baseURL: "/api" });

client.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("fleetflow.token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && sessionStorage.getItem("fleetflow.token")) {
      sessionStorage.removeItem("fleetflow.token");
      window.dispatchEvent(new Event("fleetflow:unauthorized"));
    }
    return Promise.reject(error);
  }
);

export const api = {
  get: (path) => client.get(path).then((response) => response.data),
  post: (path, data) => client.post(path, data).then((response) => response.data),
  put: (path, data) => client.put(path, data).then((response) => response.data),
  delete: (path) => client.delete(path),
  list: (resource) => client.get(`/${resource}`).then((response) => response.data.items),
  create: (resource, data) => client.post(`/${resource}`, data).then((response) => response.data.item),
  update: (resource, id, data) => client.put(`/${resource}/${encodeURIComponent(id)}`, data)
    .then((response) => response.data.item),
  remove: (resource, id) => client.delete(`/${resource}/${encodeURIComponent(id)}`),
};

export function getApiError(error) {
  return error.response?.data?.error || "The request failed. Check your connection and try again.";
}
