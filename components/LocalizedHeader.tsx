"use client";

import PageHeader from "@/components/PageHeader";
import { useI18n } from "@/components/providers/LanguageProvider";
import type { MessageKey } from "@/lib/i18n";

/** PageHeader for server-rendered pages: pass message keys, translated on the client. */
export default function LocalizedHeader({ title, subtitle }: { title: MessageKey; subtitle?: MessageKey }) {
  const { t } = useI18n();
  return <PageHeader title={t(title)} subtitle={subtitle ? t(subtitle) : undefined} />;
}
