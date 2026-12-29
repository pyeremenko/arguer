ALTER TABLE "llm_calls" ADD COLUMN "replica_id" uuid;--> statement-breakpoint
ALTER TABLE "versions" ADD COLUMN "opening_reason" text;--> statement-breakpoint
ALTER TABLE "versions" ADD COLUMN "replicas_left" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "versions" ADD COLUMN "lease_id" uuid;--> statement-breakpoint
ALTER TABLE "versions" ADD COLUMN "lease_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "llm_calls" ADD CONSTRAINT "llm_calls_replica_id_replicas_id_fk" FOREIGN KEY ("replica_id") REFERENCES "public"."replicas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "llm_calls_replica_idx" ON "llm_calls" USING btree ("replica_id");