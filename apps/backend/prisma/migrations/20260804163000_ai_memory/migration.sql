-- Phase 7: AI Memory — incidents, knowledge base, patterns, hybrid retrieval indexes.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE "IncidentOutcome" AS ENUM ('OPEN', 'RESOLVED', 'FAILED', 'REJECTED');
CREATE TYPE "TimeBucket" AS ENUM ('BACKUP_WINDOW', 'BUSINESS_HOURS', 'OFF_HOURS', 'UNKNOWN');

CREATE TABLE "incidents" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "server_id" TEXT,
    "alert_id" TEXT,
    "alert_type" TEXT NOT NULL,
    "time_bucket" "TimeBucket" NOT NULL DEFAULT 'UNKNOWN',
    "narrative_text" TEXT NOT NULL,
    "root_cause" TEXT,
    "recommended_fix" TEXT,
    "resolution_notes" TEXT,
    "outcome" "IncidentOutcome" NOT NULL DEFAULT 'OPEN',
    "confidence_evidence" JSONB,
    "confidence_score" DOUBLE PRECISION,
    "merged_into_pattern_id" TEXT,
    "diagnosed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "knowledge_base_entries" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "server_id" TEXT,
    "alert_type" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "source_incident_id" TEXT,
    "approved_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "knowledge_base_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "incident_patterns" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "alert_type" TEXT NOT NULL,
    "server_id" TEXT,
    "fingerprint" TEXT NOT NULL,
    "occurrence_count" INTEGER NOT NULL DEFAULT 1,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sample_narrative" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incident_patterns_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "incidents_org_id_server_id_alert_type_idx" ON "incidents"("org_id", "server_id", "alert_type");
CREATE INDEX "incidents_org_id_diagnosed_at_idx" ON "incidents"("org_id", "diagnosed_at");
CREATE INDEX "incidents_org_id_outcome_idx" ON "incidents"("org_id", "outcome");

-- Hybrid retrieval: full-text + trigram on narrative text.
CREATE INDEX "incidents_narrative_fts_idx" ON "incidents"
  USING GIN (to_tsvector('english', coalesce("narrative_text", '')));
CREATE INDEX "incidents_narrative_trgm_idx" ON "incidents"
  USING GIN ("narrative_text" gin_trgm_ops);

CREATE INDEX "knowledge_base_entries_org_id_alert_type_idx" ON "knowledge_base_entries"("org_id", "alert_type");
CREATE INDEX "knowledge_base_entries_body_trgm_idx" ON "knowledge_base_entries"
  USING GIN ("body" gin_trgm_ops);

CREATE UNIQUE INDEX "incident_patterns_org_id_fingerprint_key" ON "incident_patterns"("org_id", "fingerprint");
CREATE INDEX "incident_patterns_org_id_alert_type_idx" ON "incident_patterns"("org_id", "alert_type");

ALTER TABLE "incidents" ADD CONSTRAINT "incidents_org_id_fkey"
  FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_server_id_fkey"
  FOREIGN KEY ("server_id") REFERENCES "servers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_alert_id_fkey"
  FOREIGN KEY ("alert_id") REFERENCES "alerts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "knowledge_base_entries" ADD CONSTRAINT "knowledge_base_entries_org_id_fkey"
  FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "knowledge_base_entries" ADD CONSTRAINT "knowledge_base_entries_server_id_fkey"
  FOREIGN KEY ("server_id") REFERENCES "servers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "knowledge_base_entries" ADD CONSTRAINT "knowledge_base_entries_source_incident_id_fkey"
  FOREIGN KEY ("source_incident_id") REFERENCES "incidents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "knowledge_base_entries" ADD CONSTRAINT "knowledge_base_entries_approved_by_user_id_fkey"
  FOREIGN KEY ("approved_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "incident_patterns" ADD CONSTRAINT "incident_patterns_org_id_fkey"
  FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "incident_patterns" ADD CONSTRAINT "incident_patterns_server_id_fkey"
  FOREIGN KEY ("server_id") REFERENCES "servers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
