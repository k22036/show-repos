import type { Repository } from "@/libs/catalog/types";

import styles from "./RepositoryList.module.css";

const dateFormatter = new Intl.DateTimeFormat("ja-JP", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "UTC",
});

export function RepositoryRow({ repository }: { repository: Repository }) {
  const { name, url, description, language, updatedAt, fork } = repository;
  const summary = description?.trim();

  return (
    <li className={styles.row}>
      <div className={styles.details}>
        <div className={styles.title}>
          <a className={styles.name} href={url}>
            {name}
          </a>
          {fork && <span className={styles.fork}>Fork</span>}
        </div>
        {summary && <p className={styles.description}>{summary}</p>}
      </div>
      <div className={styles.language}>
        <span className="sr-only">主な言語：</span>
        {language && <span className={styles.languageDot} aria-hidden="true" />}
        {language || "未設定"}
      </div>
      <div>
        <span className="sr-only">更新日：</span>
        <time className={styles.updatedAt} dateTime={updatedAt}>
          {dateFormatter.format(Date.parse(updatedAt))}
        </time>
      </div>
    </li>
  );
}
