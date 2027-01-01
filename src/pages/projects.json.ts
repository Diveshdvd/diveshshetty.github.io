import { projects, projectLink } from "../lib/projects";
export const GET = () =>
  Response.json({
    author: "Divesh Shetty",
    projects: projects.map(({ slug, name, tag }) => ({
      name,
      category: tag,
      path: projectLink(slug),
    })),
  });
