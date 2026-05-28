import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});

export const signUpSchema = signInSchema.extend({
  fullName: z.string().min(2, "Enter your full name")
});

export const forgotPasswordSchema = z.object({
  email: z.string().email()
});

export const resetPasswordSchema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit reset code"),
  newPassword: z.string().min(6),
  confirmPassword: z.string().min(6)
}).refine((value) => value.newPassword === value.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"]
});

export const accountProfileSchema = z.object({
  fullName: z.string().min(2, "Enter your full name"),
  email: z.string().email(),
  redirectTo: z.string().optional()
});

export const accountPasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6),
  confirmPassword: z.string().min(6),
  redirectTo: z.string().optional()
}).refine((value) => value.newPassword === value.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"]
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1),
  redirectTo: z.string().optional()
});

export const bookingSchema = z.object({
  sessionInstanceId: z.string().uuid()
});

export const attendanceSchema = z.object({
  bookingId: z.string().uuid(),
  status: z.enum(["attended", "no_show", "partial"]),
  notes: z.string().max(1000).optional()
});

export const reviewSchema = z.object({
  bookingId: z.string().uuid(),
  sessionInstanceId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(600).optional().default(""),
  makePublic: z.preprocess((value) => value === true || value === "true" || value === "on", z.boolean()).default(false),
  redirectTo: z.string().optional()
}).refine((value) => !value.makePublic || value.comment.length >= 12, {
  message: "Public reviews need at least 12 characters of feedback",
  path: ["comment"]
});

export const notificationReadSchema = z.object({
  notificationId: z.string().uuid().optional(),
  markAll: z.preprocess((value) => value === true || value === "true" || value === "on", z.boolean()).default(false),
  redirectTo: z.string().optional()
}).refine((value) => value.markAll || !!value.notificationId, {
  message: "Choose a notification to mark as read",
  path: ["notificationId"]
});

export const contactSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name"),
  email: z.string().email(),
  subject: z.string().trim().min(2, "Enter a subject").max(120),
  message: z.string().trim().min(10, "Enter at least 10 characters in your message").max(3000),
  redirectTo: z.string().optional()
});

export const freeSessionSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(30, "Enter a valid phone number")
    .regex(/^[0-9+()\-\s]+$/, "Enter a valid phone number"),
  email: z.string().email("Enter a valid email address"),
  website: z.string().trim().max(200).optional().default("")
});
