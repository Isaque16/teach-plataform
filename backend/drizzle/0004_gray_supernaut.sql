ALTER TABLE "reviews" ADD COLUMN "reviewer_id" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "target_user_id" text;--> statement-breakpoint
UPDATE "reviews" SET "reviewer_id" = "student_id", "target_user_id" = "teacher_id";--> statement-breakpoint
ALTER TABLE "reviews" ALTER COLUMN "reviewer_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "reviews" ALTER COLUMN "target_user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_target_user_id_users_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reviews_target_created_idx" ON "reviews" USING btree ("target_user_id","created_at");