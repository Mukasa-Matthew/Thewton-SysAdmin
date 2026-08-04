-- Phase 8: approval-gated automation actions, execution logs, rollback snapshots.

CREATE TYPE "AutomationActionType" AS ENUM ('RESTART_SERVICE', 'RESTART_CONTAINER', 'RESTART_VM', 'RUN_SCRIPT');
CREATE TYPE "AutomationActionStatus" AS ENUM ('PENDING_APPROVAL', 'REJECTED', 'APPROVED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'ROLLED_BACK');
CREATE TYPE "AutomationLogPhase" AS ENUM ('PRECHECK', 'EXECUTE', 'ROLLBACK');

CREATE TABLE "automation_actions" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "server_id" TEXT NOT NULL,
    "incident_id" TEXT,
    "type" "AutomationActionType" NOT NULL,
    "status" "AutomationActionStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "params" JSONB NOT NULL,
    "title" TEXT NOT NULL,
    "rationale" TEXT,
    "proposed_by_user_id" TEXT NOT NULL,
    "approved_by_user_id" TEXT,
    "rejected_by_user_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "executed_at" TIMESTAMP(3),
    "rolled_back_at" TIMESTAMP(3),
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "automation_actions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "automation_execution_logs" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "action_id" TEXT NOT NULL,
    "phase" "AutomationLogPhase" NOT NULL,
    "command" TEXT NOT NULL,
    "exit_code" INTEGER,
    "stdout" TEXT NOT NULL DEFAULT '',
    "stderr" TEXT NOT NULL DEFAULT '',
    "started_at" TIMESTAMP(3) NOT NULL,
    "finished_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "automation_execution_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "automation_rollback_snapshots" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "action_id" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "automation_rollback_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "automation_actions_org_id_status_idx" ON "automation_actions"("org_id", "status");
CREATE INDEX "automation_actions_org_id_server_id_idx" ON "automation_actions"("org_id", "server_id");
CREATE INDEX "automation_execution_logs_action_id_started_at_idx" ON "automation_execution_logs"("action_id", "started_at");
CREATE UNIQUE INDEX "automation_rollback_snapshots_action_id_key" ON "automation_rollback_snapshots"("action_id");

ALTER TABLE "automation_actions" ADD CONSTRAINT "automation_actions_org_id_fkey"
  FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "automation_actions" ADD CONSTRAINT "automation_actions_server_id_fkey"
  FOREIGN KEY ("server_id") REFERENCES "servers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "automation_actions" ADD CONSTRAINT "automation_actions_incident_id_fkey"
  FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "automation_actions" ADD CONSTRAINT "automation_actions_proposed_by_user_id_fkey"
  FOREIGN KEY ("proposed_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "automation_actions" ADD CONSTRAINT "automation_actions_approved_by_user_id_fkey"
  FOREIGN KEY ("approved_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "automation_actions" ADD CONSTRAINT "automation_actions_rejected_by_user_id_fkey"
  FOREIGN KEY ("rejected_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "automation_execution_logs" ADD CONSTRAINT "automation_execution_logs_org_id_fkey"
  FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "automation_execution_logs" ADD CONSTRAINT "automation_execution_logs_action_id_fkey"
  FOREIGN KEY ("action_id") REFERENCES "automation_actions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "automation_rollback_snapshots" ADD CONSTRAINT "automation_rollback_snapshots_org_id_fkey"
  FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "automation_rollback_snapshots" ADD CONSTRAINT "automation_rollback_snapshots_action_id_fkey"
  FOREIGN KEY ("action_id") REFERENCES "automation_actions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
