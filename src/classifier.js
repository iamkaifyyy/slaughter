
const categories = [
  {
    name: "Docker",
    pattern: /com\.docker|docker-proxy|dockerd/i
  },
  {
    name: "Database",
    pattern: /mongod|postgres|mysqld|redis-server|mariadbd/i
  },
  {
    name: "Mobile Development",
    pattern: /expo|metro/i
  },
  {
    name: "Frontend / Development",
    pattern: /vite|next dev|next-server|react-scripts|webpack|angular|ng serve|storybook|astro|nuxt|parcel|svelte|vue-cli/i
  },
  {
    name: "Backend / API",
    pattern: /express|nest|fastify|uvicorn|gunicorn|django|flask|node .*server\.js|node .*app\.js/i
  }
];

const protectedProcesses = [
  /rapportd/i,
  /controlcenter/i,
  /figma_agent/i,
  /antigravity/i,
  /com\.docker/i,
  /electron/i,
  /windowserver/i,
  /launchd/i
];

export function classifyProcess(process) {
  const details = [
    process.name,
    process.command
  ].join(" ");

  const isProtected = protectedProcesses.some(
    (pattern) => pattern.test(details)
  );

  const category = categories.find((item) =>
    item.pattern.test(details)
  );

  const categoryName =
    category?.name || "Other / Unknown";

  const safeToTerminate =
    !isProtected &&
    (
      categoryName === "Frontend / Development" ||
      categoryName === "Backend / API" ||
      categoryName === "Mobile Development"
    );

  return {
    ...process,
    category: categoryName,
    safeToTerminate
  };
}

export function categorizeProcesses(processes) {
  return processes.map(classifyProcess);
}

