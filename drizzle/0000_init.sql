CREATE TYPE "public"."assessment_kind" AS ENUM('check', 'outcome');--> statement-breakpoint
CREATE TYPE "public"."author" AS ENUM('persona_a', 'persona_b', 'user');--> statement-breakpoint
CREATE TYPE "public"."call_purpose" AS ENUM('opening', 'replica', 'check', 'outcome');--> statement-breakpoint
CREATE TYPE "public"."replica_status" AS ENUM('streaming', 'complete', 'failed');--> statement-breakpoint
CREATE TYPE "public"."version_status" AS ENUM('ready', 'running', 'paused', 'ended');--> statement-breakpoint
CREATE TABLE "assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version_id" uuid NOT NULL,
	"kind" "assessment_kind" NOT NULL,
	"last_replica_number" integer NOT NULL,
	"result" jsonb NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "discussions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "llm_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"version_id" uuid,
	"purpose" "call_purpose" NOT NULL,
	"model" text NOT NULL,
	"input_tokens" integer,
	"output_tokens" integer,
	"searches" integer DEFAULT 0 NOT NULL,
	"cost_usd" numeric(12, 6) NOT NULL,
	"cost_is_estimate" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "llm_calls_cost_not_negative" CHECK ("llm_calls"."cost_usd" >= 0)
);
--> statement-breakpoint
CREATE TABLE "replicas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"author" "author" NOT NULL,
	"text" text DEFAULT '' NOT NULL,
	"original_text" text,
	"edited_at" timestamp with time zone,
	"sources" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"model" text,
	"status" "replica_status" DEFAULT 'complete' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "replicas_number_unique" UNIQUE("version_id","number"),
	CONSTRAINT "replicas_number_positive" CHECK ("replicas"."number" > 0)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"discussion_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"topic" text NOT NULL,
	"language" text NOT NULL,
	"personas" jsonb NOT NULL,
	"max_words" integer NOT NULL,
	"pause_after" integer NOT NULL,
	"cost_limit_usd" numeric(12, 6) NOT NULL,
	"status" "version_status" DEFAULT 'ready' NOT NULL,
	"status_reason" text,
	"first_speaker" "author",
	"opening_angle" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "versions_number_unique" UNIQUE("discussion_id","number"),
	CONSTRAINT "versions_number_positive" CHECK ("versions"."number" > 0),
	CONSTRAINT "versions_two_personas" CHECK (jsonb_array_length("versions"."personas") = 2),
	CONSTRAINT "versions_max_words_positive" CHECK ("versions"."max_words" > 0),
	CONSTRAINT "versions_pause_after_positive" CHECK ("versions"."pause_after" > 0),
	CONSTRAINT "versions_cost_limit_positive" CHECK ("versions"."cost_limit_usd" > 0),
	CONSTRAINT "versions_first_speaker_persona" CHECK ("versions"."first_speaker" <> 'user')
);
--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_version_id_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discussions" ADD CONSTRAINT "discussions_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_calls" ADD CONSTRAINT "llm_calls_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_calls" ADD CONSTRAINT "llm_calls_version_id_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "replicas" ADD CONSTRAINT "replicas_version_id_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "versions" ADD CONSTRAINT "versions_discussion_id_discussions_id_fk" FOREIGN KEY ("discussion_id") REFERENCES "public"."discussions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assessments_version_idx" ON "assessments" USING btree ("version_id","created_at");--> statement-breakpoint
CREATE INDEX "discussions_owner_idx" ON "discussions" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "llm_calls_version_idx" ON "llm_calls" USING btree ("version_id");--> statement-breakpoint
CREATE INDEX "llm_calls_user_idx" ON "llm_calls" USING btree ("user_id","created_at");