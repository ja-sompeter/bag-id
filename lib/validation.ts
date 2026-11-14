import { z } from "zod";
import { LUGGAGE_TYPES } from "@/lib/types";

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((value) => (value === "" ? null : value));

const optionalDate = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "Use a valid date.")
  .transform((value) => (value === "" ? null : value));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(160, "That email address is too long.")
  .email("Enter a valid email address.");

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use at most 72 characters.");

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(120, "That name is too long."),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    terms: z.literal("on", { message: "Please accept the terms to continue." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export const resetSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const contactSchema = z.object({
  token: z.string().trim().min(8).max(64),
  senderName: z.string().trim().min(1, "Tell the owner your name.").max(80, "That name is too long."),
  senderEmail: emailSchema,
  message: z
    .string()
    .trim()
    .min(10, "Add a few more details so the owner can help.")
    .max(2000, "Keep your message under 2000 characters."),
});

const phoneSchema = z
  .string()
  .trim()
  .max(25, "That phone number is too long.")
  .refine(
    (value) => value === "" || /^[+()\d\s-]{6,25}$/.test(value),
    "Use digits, spaces, +, - or parentheses.",
  );

export const accountSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120, "That name is too long."),
  phone: phoneSchema,
  altContact: optionalText(120, "Keep this under 120 characters."),
  preferredLanguage: z.enum(["en", "sk"]),
});

export const luggageSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(120, "That name is too long."),
    contactEmail: z.union([z.literal(""), emailSchema]).transform((value) => (value === "" ? null : value)),
    phone: phoneSchema,
    altContact: optionalText(120, "Keep this under 120 characters."),
    luggageName: z
      .string()
      .trim()
      .min(1, "Give this luggage a name.")
      .max(80, "Keep the name under 80 characters."),
    luggageType: z.enum(LUGGAGE_TYPES as [string, ...string[]]),
    brand: optionalText(60, "Keep the brand under 60 characters."),
    colour: optionalText(40, "Keep the colour under 40 characters."),
    size: optionalText(40, "Keep the size under 40 characters."),
    description: optionalText(600, "Keep the description under 600 characters."),
    distinguishingFeatures: optionalText(300, "Keep this under 300 characters."),
    departureCity: optionalText(80, "Keep this under 80 characters."),
    departureCountry: optionalText(60, "Keep this under 60 characters."),
    destinationCity: optionalText(80, "Keep this under 80 characters."),
    destinationCountry: optionalText(60, "Keep this under 60 characters."),
    airline: optionalText(80, "Keep this under 80 characters."),
    flightNumber: optionalText(20, "Keep the flight number under 20 characters."),
    departureDate: optionalDate,
    returnDate: optionalDate,
    travelNotes: optionalText(500, "Keep these notes under 500 characters."),
  })
  .refine(
    (data) =>
      !data.departureDate || !data.returnDate || new Date(data.returnDate) >= new Date(data.departureDate),
    { path: ["returnDate"], message: "The return date must be after the departure date." },
  );

export const activationSchema = z.object({
  code: z.string().trim().min(6, "Enter the activation code from your tag.").max(40),
  luggageName: z
    .string()
    .trim()
    .min(1, "Give this luggage a name.")
    .max(80, "Keep the name under 80 characters."),
  luggageType: z.enum(LUGGAGE_TYPES as [string, ...string[]]),
});

export const generateTagsSchema = z.object({
  batchName: z.string().trim().min(2, "Name this batch.").max(80),
  count: z.coerce.number().int().min(1).max(100),
});
