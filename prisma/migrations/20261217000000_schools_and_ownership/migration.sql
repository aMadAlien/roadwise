CREATE TYPE "SchoolModerationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "PublicationStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'HIDDEN');
CREATE TYPE "MembershipStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');
CREATE TYPE "MembershipRequester" AS ENUM ('INSTRUCTOR', 'SCHOOL');

ALTER TABLE "Instructor" ADD COLUMN "ownerTelegramId" BIGINT;
CREATE UNIQUE INDEX "Instructor_ownerTelegramId_key" ON "Instructor"("ownerTelegramId");
ALTER TABLE "Instructor" ADD CONSTRAINT "Instructor_ownerTelegramId_fkey"
  FOREIGN KEY ("ownerTelegramId") REFERENCES users(telegram_id) ON DELETE SET NULL;

CREATE TABLE "DrivingSchool" (
  "id" TEXT PRIMARY KEY,
  "slug" TEXT NOT NULL UNIQUE,
  "ownerTelegramId" BIGINT NOT NULL REFERENCES users(telegram_id) ON DELETE RESTRICT,
  "moderationStatus" "SchoolModerationStatus" NOT NULL DEFAULT 'PENDING',
  "publicationStatus" "PublicationStatus" NOT NULL DEFAULT 'DRAFT',
  "name" TEXT NOT NULL,
  "shortDescription" TEXT,
  "description" TEXT,
  "city" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "website" TEXT,
  "socialUrls" TEXT[] NOT NULL,
  "categories" TEXT[] NOT NULL,
  "theoryFormat" TEXT NOT NULL,
  "theoryPrice" INTEGER,
  "practicePrice" INTEGER,
  "duration" TEXT,
  "transmissions" TEXT[] NOT NULL,
  "individualSchedule" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "DrivingSchool_moderationStatus_publicationStatus_city_idx" ON "DrivingSchool"("moderationStatus", "publicationStatus", "city");
CREATE INDEX "DrivingSchool_ownerTelegramId_idx" ON "DrivingSchool"("ownerTelegramId");

CREATE TABLE "SchoolImage" (
  "id" TEXT PRIMARY KEY,
  "schoolId" TEXT NOT NULL REFERENCES "DrivingSchool"("id") ON DELETE CASCADE,
  "kind" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "content" BYTEA NOT NULL
);
CREATE UNIQUE INDEX "SchoolImage_schoolId_kind_position_key" ON "SchoolImage"("schoolId", "kind", "position");

CREATE TABLE "SchoolMembership" (
  "id" TEXT PRIMARY KEY,
  "instructorId" TEXT NOT NULL REFERENCES "Instructor"("id") ON DELETE CASCADE,
  "schoolId" TEXT NOT NULL REFERENCES "DrivingSchool"("id") ON DELETE CASCADE,
  "status" "MembershipStatus" NOT NULL DEFAULT 'PENDING',
  "requestedBy" "MembershipRequester" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "SchoolMembership_instructorId_schoolId_key" ON "SchoolMembership"("instructorId", "schoolId");
CREATE INDEX "SchoolMembership_schoolId_status_idx" ON "SchoolMembership"("schoolId", "status");
