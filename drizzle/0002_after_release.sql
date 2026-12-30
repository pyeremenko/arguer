ALTER TYPE "public"."assessment_kind" ADD VALUE 'claims';--> statement-breakpoint
ALTER TYPE "public"."call_purpose" ADD VALUE 'claims';--> statement-breakpoint
ALTER TYPE "public"."call_purpose" ADD VALUE 'suggest';--> statement-breakpoint
CREATE TABLE "saved_personas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"persona" jsonb NOT NULL,
	"key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saved_personas_key_unique" UNIQUE("owner_id","key")
);
--> statement-breakpoint
CREATE TABLE "shares" (
	"version_id" uuid PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shares_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user_limits" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"monthly_usd" numeric(12, 6) NOT NULL,
	CONSTRAINT "user_limits_not_negative" CHECK ("user_limits"."monthly_usd" >= 0)
);
--> statement-breakpoint
ALTER TABLE "saved_personas" ADD CONSTRAINT "saved_personas_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_version_id_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_limits" ADD CONSTRAINT "user_limits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;