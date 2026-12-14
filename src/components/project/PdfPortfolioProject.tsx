"use client";

import Link from "next/link";
import type { Project } from "@/types/project";
import { useLanguage } from "@/lib/useLanguage";
import styles from "./pdf-portfolio.module.css";

export default function PdfPortfolioProject({ project, nextProject }: { project: Project; nextProject?: Project }) {
  const { language } = useLanguage();
  return (
    <div className={styles.root} lang={language === "zh" ? "zh-CN" : "en"}>
      <main className={styles.pages} aria-label={project.title[language]}>
        {project.pages?.map((page, index) => (
          // Serve the lossless original directly: avoid recompressing fine drawing text.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={page.src} className={styles.page} src={page.src}
            width={page.width} height={page.height}
            alt={`${project.title[language]} — ${index + 1}`}
            loading={index === 0 ? "eager" : "lazy"}
            fetchPriority={index === 0 ? "high" : "auto"} decoding="async" />
        ))}
      </main>
      <footer className={styles.end}>
        {nextProject ? <Link prefetch={false} href={`/projects/${nextProject.slug}?lang=${language}`}>
          <span>{language === "zh" ? "下一项目 →" : "NEXT PROJECT →"}</span><strong>{nextProject.slug === "xinhua-road" && language === "zh" ? "新华路城市更新" : nextProject.title[language]}</strong>
        </Link> : <Link href={`/?lang=${language}`}><span>{language === "zh" ? "返回目录 ↑" : "BACK TO DIRECTORY ↑"}</span></Link>}
      </footer>
    </div>
  );
}
