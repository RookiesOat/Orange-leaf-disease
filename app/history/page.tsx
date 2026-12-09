import type { Metadata } from "next";
import HistoryView from "@/components/HistoryView";

export const metadata: Metadata = { title: "ประวัติการตรวจ / History" };

export default function HistoryPage() {
  return <HistoryView />;
}
