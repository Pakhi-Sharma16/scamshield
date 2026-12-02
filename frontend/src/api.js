// Small fetch wrapper. The login token lives in sessionStorage (cleared when the tab closes).
export async function api(path, { method = "GET", body, token } = {}) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const d = data.detail;
    throw new Error(typeof d === "string" ? d : r.status === 422 ? "Please check the details you entered." : "Something went wrong.");
  }
  return data;
}
export const loadUser = () => { try { return JSON.parse(sessionStorage.getItem("ss_user")); } catch (e) { return null; } };
export const saveUser = (u) => { try { u ? sessionStorage.setItem("ss_user", JSON.stringify(u)) : sessionStorage.removeItem("ss_user"); } catch (e) { /* storage can be blocked */ } };