// The deployed API supports one status per request. Read every page before
// combining statuses so a matching property is never lost at a page boundary.
export async function loadCurrentProjects(getPage, params) {
  const filters = { ...params };
  delete filters.status;
  const records = new Map();
  let page = 1;
  let pages = 1;
  do {
    const data = await getPage({ ...filters, page, limit: 100 });
    if (!data?.success || !Array.isArray(data.projects)) {
      throw new Error("Unable to load current projects.");
    }
    for (const project of data.projects) {
      if (["under-construction", "ready-possession"].includes(project.status)) {
        records.set(project._id, project);
      }
    }
    pages = Math.max(1, data.pagination?.pages || 1);
    page++;
  } while (page <= pages);
  return { success: true, projects: [...records.values()] };
}

export function paginateProjects(data, page, limit) {
  const total = data.projects.length;
  return {
    ...data,
    projects: data.projects.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}
