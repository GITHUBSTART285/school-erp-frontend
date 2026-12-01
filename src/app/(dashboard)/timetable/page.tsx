import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Timetable",
};

export default function TimetablePage() {
  return (
    <h1 className="text-2xl font-semibold tracking-tight">Timetable</h1>
  );
}
