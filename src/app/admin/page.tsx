import type { Metadata } from "next";
import { AdminEntry } from "./admin-entry";

export const metadata: Metadata = {
  title: "Admin — Grace Choi Real Estate",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminEntry />;
}
