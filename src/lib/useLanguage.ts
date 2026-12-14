"use client";

import { useCallback, useEffect, useState } from "react";
import type { Language } from "@/types/project";

const STORAGE_KEY = "zoya-house-language";

function detectLanguage(): Language {
  try {
    const query = new URL(location.href).searchParams.get("lang");
    if (query === "zh" || query === "en") return query;
  } catch {}
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "zh";
  } catch {
    return "zh";
  }
}

function persistLanguage(language: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {}
  const url = new URL(location.href);
  url.searchParams.set("lang", language);
  history.replaceState(history.state, "", url);
}

/**
 * 统一的中英文状态：优先读取地址栏 ?lang=，其次读取 localStorage。
 * 所有页面共用同一个 key（zoya-house-language）。
 */
export function useLanguage() {
  const [language, setLanguage] = useState<Language>("zh");

  useEffect(() => {
    setLanguage(detectLanguage());
  }, []);

  const toggle = useCallback(() => {
    setLanguage((current) => {
      const next: Language = current === "en" ? "zh" : "en";
      persistLanguage(next);
      return next;
    });
  }, []);

  return { language, isEnglish: language === "en", toggle };
}
