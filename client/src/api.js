async function getJson(url) {
  let res;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } });
  } catch {
    const err = new Error("Can't reach the server");
    err.network = true;
    throw err;
  }
  let body = null;
  try { body = await res.json(); } catch { /* not json */ }
  if (!res.ok) {
    const err = new Error((body && body.error) || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return body;
}

export const fetchProblems = () => getJson('/api/problems');
export const fetchProblem = (slug) => getJson(`/api/problems/${encodeURIComponent(slug)}`);
export const fetchConcepts = () => getJson('/api/concepts');
export const fetchConcept = (slug) => getJson(`/api/concepts/${encodeURIComponent(slug)}`);
