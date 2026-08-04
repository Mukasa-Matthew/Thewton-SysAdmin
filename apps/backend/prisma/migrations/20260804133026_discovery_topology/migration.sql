-- CreateEnum
CREATE TYPE "InfraNodeType" AS ENUM ('SERVER', 'CONTAINER', 'VM', 'HYPERVISOR', 'NETWORK_DEVICE');

-- CreateEnum
CREATE TYPE "InfraEdgeType" AS ENUM ('RUNS_ON', 'CONNECTED_TO', 'MANAGES');

-- CreateEnum
CREATE TYPE "DiscoverySourceType" AS ENUM ('PROXMOX');

-- CreateTable
CREATE TABLE "infra_nodes" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "type" "InfraNodeType" NOT NULL,
    "name" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "metadata" JSONB,
    "server_id" TEXT,
    "source_id" TEXT,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "infra_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "infra_edges" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "type" "InfraEdgeType" NOT NULL,
    "from_id" TEXT NOT NULL,
    "to_id" TEXT NOT NULL,

    CONSTRAINT "infra_edges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discovery_sources" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "DiscoverySourceType" NOT NULL,
    "encrypted_config" TEXT NOT NULL,
    "last_run_at" TIMESTAMP(3),
    "last_run_status" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "discovery_sources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "infra_nodes_org_id_type_idx" ON "infra_nodes"("org_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "infra_nodes_org_id_external_id_key" ON "infra_nodes"("org_id", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "infra_edges_from_id_to_id_type_key" ON "infra_edges"("from_id", "to_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "discovery_sources_org_id_name_key" ON "discovery_sources"("org_id", "name");

-- AddForeignKey
ALTER TABLE "infra_nodes" ADD CONSTRAINT "infra_nodes_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "infra_nodes" ADD CONSTRAINT "infra_nodes_server_id_fkey" FOREIGN KEY ("server_id") REFERENCES "servers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "infra_nodes" ADD CONSTRAINT "infra_nodes_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "discovery_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "infra_edges" ADD CONSTRAINT "infra_edges_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "infra_edges" ADD CONSTRAINT "infra_edges_from_id_fkey" FOREIGN KEY ("from_id") REFERENCES "infra_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "infra_edges" ADD CONSTRAINT "infra_edges_to_id_fkey" FOREIGN KEY ("to_id") REFERENCES "infra_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovery_sources" ADD CONSTRAINT "discovery_sources_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
