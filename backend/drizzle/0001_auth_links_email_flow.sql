-- Old auth links were keyed by user_id and cannot be migrated to the email-based flow.
DELETE FROM "auth_links";--> statement-breakpoint
ALTER TABLE "auth_links" DROP CONSTRAINT "auth_links_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "auth_links" DROP COLUMN "user_id";--> statement-breakpoint
ALTER TABLE "auth_links" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone;--> statement-breakpoint
ALTER TABLE "auth_links" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "auth_links" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "auth_links" ADD COLUMN "email" varchar(255) NOT NULL;--> statement-breakpoint
ALTER TABLE "auth_links" ADD COLUMN "expires_at" timestamp with time zone NOT NULL;--> statement-breakpoint
ALTER TABLE "auth_links" ADD COLUMN "used_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "auth_links_email_created_at_idx" ON "auth_links" USING btree ("email","created_at");