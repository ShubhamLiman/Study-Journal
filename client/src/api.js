// The .json endings are real files on a host without a server; the local server accepts them too.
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

export const fetchProblems = () => getJson('/api/problems.json');
export const fetchProblem = (slug) => getJson(`/api/problems/${encodeURIComponent(slug)}.json`);
export const fetchConcepts = () => getJson('/api/concepts.json');
export const fetchConcept = (slug) => getJson(`/api/concepts/${encodeURIComponent(slug)}.json`);
export const fetchCourse = () => getJson('/api/course.json');
export const fetchLesson = (id) => getJson(`/api/course/${encodeURIComponent(id)}.json`);
export const fetchDsaCourse = () => getJson('/api/dsa.json');
export const fetchDsaLesson = (id) => getJson(`/api/dsa/${encodeURIComponent(id)}.json`);
export const fetchLinuxCourse = () => getJson('/api/linux.json');
export const fetchLinuxLesson = (id) => getJson(`/api/linux/${encodeURIComponent(id)}.json`);
// The tutor's two dashboards: { localOnly, source, modified, data }. Online, localOnly is true and there is no data.
export const fetchProgress = () => getJson('/api/progress.json');
export const fetchNotes = () => getJson('/api/notes.json');
