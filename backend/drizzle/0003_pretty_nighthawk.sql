ALTER TABLE "bookings" ADD COLUMN "availability_id" text;--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "lessons_per_month" integer DEFAULT 4 NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_availability_id_availabilities_id_fk" FOREIGN KEY ("availability_id") REFERENCES "public"."availabilities"("id") ON DELETE set null ON UPDATE no action;