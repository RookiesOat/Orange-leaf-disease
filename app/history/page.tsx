import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import HistoryList from "@/components/HistoryList";

export const metadata: Metadata = { title: "ประวัติการตรวจ" };

export default function HistoryPage() {
  return (
    <>
      <PageHeader title="ประวัติการตรวจ" subtitle="ผลการสแกนที่บันทึกไว้" />
      <HistoryList />
    </>
  );
}
