import HouseHomepage from "@/components/house/HouseHomepage";
import { projects } from "@/content/projects";

// 视觉上隐藏、但搜索引擎和读屏软件可读的内容（首页主体是一个互动 iframe）。
const visuallyHidden = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
} as const;

export default function Home() {
  const entries = projects.map((project) => ({
    slug: project.slug,
    title: { zh: project.title.zh, en: project.title.en || project.title.zh },
    category: [...project.category],
    year: String(project.year),
    order: project.order,
  }));
  const sorted = [...projects].sort((a, b) => a.order - b.order);

  return (
    <>
      <HouseHomepage projects={entries} />
      <div style={visuallyHidden}>
        <h1>Zoya Yin — Portfolio</h1>
        <p>
          Architecture, spatial design, digital practice and visual work by Zoya Yin.
          空间设计、数字实践与视觉作品集。
        </p>
        <nav aria-label="作品目录 / Projects">
          <ul>
            {sorted.map((project) => (
              <li key={project.slug}>
                <a href={`/projects/${project.slug}`}>
                  {project.title.zh} / {project.title.en}
                </a>
              </li>
            ))}
            <li>
              <a href="/about">About</a>
            </li>
          </ul>
        </nav>
      </div>
    </>
  );
}
