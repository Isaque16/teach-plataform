ALTER TABLE "profiles" ALTER COLUMN "country" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "plan_id" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;