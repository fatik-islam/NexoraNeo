export type Role = "user" | "facilitator" | "admin";
export type MeetingProvider = "zoom" | "google_meet" | "microsoft_teams" | "custom";

export type Profile = {
  id: string;
  auth_user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: Role;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

export type SessionCategory = {
  id: string;
  name: string;
  slug: string;
  description: string;
};

export type Facilitator = {
  id: string;
  user_id: string | null;
  name: string;
  title: string;
  bio: string;
  expertise_tags: string[];
  avatar_url: string | null;
  is_active: boolean;
};

export type SessionTemplate = {
  id: string;
  category_id: string;
  title: string;
  slug: string;
  description: string;
  learning_objectives: string[];
  duration_minutes: number;
  pd_hours: number;
  base_price: number;
  stripe_price_id: string | null;
  delivery_modes: string[];
  certificate_eligible: boolean;
  coming_soon: boolean;
  max_attendees_default: number | null;
  status: "draft" | "published" | "archived";
  created_at: string;
  updated_at: string;
};

export type SessionInstance = {
  id: string;
  session_template_id: string;
  facilitator_id: string | null;
  start_time: string;
  end_time: string;
  date_announced: boolean;
  timezone: string;
  delivery_mode: "online" | "in_person" | "hybrid";
  location: string | null;
  meeting_url: string | null;
  meeting_provider: MeetingProvider;
  host_meeting_url: string | null;
  access_instructions: string | null;
  capacity: number | null;
  status: "draft" | "published" | "completed" | "cancelled";
  created_at: string;
  updated_at: string;
};

export type Booking = {
  id: string;
  user_id: string;
  session_instance_id: string;
  status: "pending_payment" | "confirmed" | "cancelled" | "refunded" | "attended" | "no_show" | "completed";
  price_paid: number;
  currency: string;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  booked_at: string;
  cancelled_at: string | null;
};

export type Review = {
  id: string;
  user_id: string;
  session_instance_id: string;
  rating: number;
  comment: string | null;
  is_public: boolean;
  created_at: string;
};

export type Notification = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

export type PublicReview = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer_name: string;
  session_title: string;
};

export type CertificateVerification = {
  verification_code: string;
  certificate_number: string;
  status: "issued" | "revoked";
  issued_at: string;
  participant_name: string;
  session_title: string;
  pd_hours: number;
  completion_date: string;
  facilitator_name: string | null;
};

export type Payment = {
  id: string;
  booking_id: string | null;
  user_id: string | null;
  amount: number;
  currency: string;
  provider: "stripe";
  provider_payment_id: string;
  provider_event_id: string | null;
  status: "unpaid" | "paid" | "failed" | "refunded" | "partial_refund";
  raw_event: unknown;
  created_at: string;
};

export type SiteContentRecord = {
  id: string;
  content_key: string;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};
