import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);

export const propertySchema = z.object({
  id: z.string().min(1).max(64),
  title: text(200).min(1),
  address: text(200),
  city: text(100),
  state: z.enum(["NY", "NJ"]),
  zip: text(10),
  price: z.number().finite().min(0).max(1_000_000_000),
  status: z.enum(["for-sale", "for-rent"]),
  type: z.enum(["house", "condo", "land", "commercial"]),
  beds: z.number().finite().min(0).max(100),
  baths: z.number().finite().min(0).max(100),
  sqft: z.number().finite().min(0).max(10_000_000),
  lotSize: text(60).optional(),
  yearBuilt: z.number().finite().min(0).max(2100),
  image: z.string().max(2000),
  gallery: z.array(z.string().max(2000)).max(40),
  featured: z.boolean().optional(),
  isNew: z.boolean().optional(),
  sample: z.boolean().optional(),
  agentId: z.string().max(64),
  description: z.string().max(5000),
  amenities: z.array(text(100)).max(60),
});

/** Body of PUT /api/admin/site — any subset of the editable documents. */
export const siteDataPatchSchema = z
  .object({
    properties: z.array(propertySchema).max(2000),
    // Shape is filled in / repaired by normalizeSiteContent on the server.
    siteContent: z.record(z.string(), z.unknown()),
    guideTabEnabled: z.record(z.string().max(64), z.boolean()),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to save");

export const loginSchema = z.object({
  password: z.string().min(1).max(200),
});

export const inquirySchema = z.object({
  name: text(100).min(1, "Please enter your name."),
  email: z.email("Please enter a valid email address.").max(200),
  phone: text(40).optional().default(""),
  message: text(5000).min(1, "Please enter a message."),
  propertyId: z.string().max(64).optional(),
  // Honeypot: real visitors never see or fill this field.
  website: z.string().max(200).optional().default(""),
  // Milliseconds between the form appearing and being submitted.
  elapsedMs: z.number().finite().optional(),
});

export type InquiryInput = z.infer<typeof inquirySchema>;
