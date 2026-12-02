// Saved-article ids (shared with the adult library's bookmarks) as live state.
import { useEffect, useState } from 'react';
import { getSavedArticleIds, subscribeSavedArticles } from '@/store/savedArticlesStore';

export function useSavedIds(): Set<string> {
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    let active = true;
    const refresh = () => getSavedArticleIds().then((s) => { if (active) setIds(new Set(s)); });
    refresh();
    const unsub = subscribeSavedArticles(refresh);
    return () => { active = false; unsub(); };
  }, []);
  return ids;
}
