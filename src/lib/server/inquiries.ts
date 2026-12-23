import "server-only";
import { randomUUID } from "node:crypto";
import { getStore } from "./store";

export interface InquiryRecord {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  property?: { id: string; title: string; address: string; price: string };
  /** sent = delivered to SMTP · failed = SMTP error · skipped = SMTP not configured */
  emailStatus: "sent" | "failed" | "skipped";
}

const KEY = "inquiries";
const MAX_STORED = 500;

export async function saveInquiry(
  input: Omit<InquiryRecord, "id" | "createdAt">
): Promise<InquiryRecord> {
  const record: InquiryRecord = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    ...input,
  };
  await getStore().update<InquiryRecord[]>(KEY, (current) =>
    [record, ...(Array.isArray(current) ? current : [])].slice(0, MAX_STORED)
  );
  return record;
}

export async function setInquiryEmailStatus(
  id: string,
  emailStatus: InquiryRecord["emailStatus"]
): Promise<void> {
  await getStore().update<InquiryRecord[]>(KEY, (current) =>
    (Array.isArray(current) ? current : []).map((r) =>
      r.id === id ? { ...r, emailStatus } : r
    )
  );
}

export async function listInquiries(): Promise<InquiryRecord[]> {
  const list = await getStore().get<InquiryRecord[]>(KEY);
  return Array.isArray(list) ? list : [];
}

export async function deleteInquiry(id: string): Promise<void> {
  await getStore().update<InquiryRecord[]>(KEY, (current) =>
    (Array.isArray(current) ? current : []).filter((r) => r.id !== id)
  );
}
