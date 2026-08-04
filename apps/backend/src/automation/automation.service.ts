import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AutomationActionStatus,
  AutomationLogPhase,
  type AutomationAction,
  type Prisma,
} from '@prisma/client';

import { AuditService } from '../audit/audit.service';
import { AppConfigService } from '../config/app-config.service';
import { CryptoService } from '../crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import { ServersService } from '../inventory/servers.service';
import { SshKeysService } from '../inventory/ssh-keys.service';
import type { ProxmoxConfig } from '../topology/proxmox-discovery.service';
import {
  buildActionCommand,
  buildRollbackCommand,
  type ActionParams,
  type BuiltCommand,
} from './action-catalog';
import { ProxmoxApiService } from './proxmox-api.service';
import { SnapshotService } from './snapshot.service';
import { SshExecutorService, type SshConnection } from './ssh-executor.service';

const ACTION_INCLUDE = {
  server: { select: { id: true, name: true, hostname: true } },
  incident: { select: { id: true, alertType: true } },
  snapshot: true,
  proposedBy: { select: { id: true, username: true } },
  approvedBy: { select: { id: true, username: true } },
  rejectedBy: { select: { id: true, username: true } },
} as const;

@Injectable()
export class AutomationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: AppConfigService,
    private readonly crypto: CryptoService,
    private readonly servers: ServersService,
    private readonly sshKeys: SshKeysService,
    private readonly ssh: SshExecutorService,
    private readonly snapshots: SnapshotService,
    private readonly proxmox: ProxmoxApiService,
  ) {}

  list(orgId: string, status?: AutomationActionStatus, limit = 100) {
    return this.prisma.automationAction.findMany({
      where: {
        orgId,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 500),
      include: ACTION_INCLUDE,
    });
  }

  async get(orgId: string, id: string) {
    const action = await this.prisma.automationAction.findFirst({
      where: { id, orgId },
      include: {
        ...ACTION_INCLUDE,
        logs: { orderBy: { startedAt: 'asc' } },
      },
    });

    if (!action) {
      throw new NotFoundException('Automation action not found');
    }

    return action;
  }

  async logs(orgId: string, id: string) {
    await this.get(orgId, id);

    return this.prisma.automationExecutionLog.findMany({
      where: { orgId, actionId: id },
      orderBy: { startedAt: 'asc' },
    });
  }

  async propose(
    orgId: string,
    actorUserId: string,
    input: {
      serverId: string;
      incidentId?: string;
      type: AutomationAction['type'];
      params: ActionParams;
      title: string;
      rationale?: string;
    },
  ) {
    await this.servers.get(orgId, input.serverId);

    if (input.incidentId) {
      const incident = await this.prisma.incident.findFirst({
        where: { id: input.incidentId, orgId },
      });

      if (!incident) {
        throw new NotFoundException('Incident not found');
      }
    }

    const built = buildActionCommand(
      input.type,
      input.params,
      this.config.automationScriptMaxChars,
    );

    const action = await this.prisma.automationAction.create({
      data: {
        orgId,
        serverId: input.serverId,
        incidentId: input.incidentId ?? null,
        type: input.type,
        status: 'PENDING_APPROVAL',
        params: built.params as Prisma.InputJsonValue,
        title: input.title.trim(),
        rationale: input.rationale?.trim() || null,
        proposedByUserId: actorUserId,
      },
      include: ACTION_INCLUDE,
    });

    await this.audit.record({
      action: 'automation.proposed',
      orgId,
      actorUserId,
      details: { id: action.id, type: action.type, serverId: action.serverId },
    });

    return action;
  }

  async approve(orgId: string, id: string, actorUserId: string) {
    const action = await this.requireStatus(orgId, id, ['PENDING_APPROVAL']);

    const updated = await this.prisma.automationAction.update({
      where: { id: action.id },
      data: {
        status: 'APPROVED',
        approvedByUserId: actorUserId,
        approvedAt: new Date(),
      },
      include: ACTION_INCLUDE,
    });

    await this.audit.record({
      action: 'automation.approved',
      orgId,
      actorUserId,
      details: { id },
    });

    return updated;
  }

  async reject(orgId: string, id: string, actorUserId: string) {
    const action = await this.requireStatus(orgId, id, ['PENDING_APPROVAL']);

    const updated = await this.prisma.automationAction.update({
      where: { id: action.id },
      data: {
        status: 'REJECTED',
        rejectedByUserId: actorUserId,
      },
      include: ACTION_INCLUDE,
    });

    await this.audit.record({
      action: 'automation.rejected',
      orgId,
      actorUserId,
      details: { id },
    });

    return updated;
  }

  async execute(orgId: string, id: string, actorUserId: string) {
    const action = await this.requireStatus(orgId, id, ['APPROVED']);
    const params = action.params as ActionParams;
    const built = buildActionCommand(
      action.type,
      params,
      this.config.automationScriptMaxChars,
    );

    await this.prisma.automationAction.update({
      where: { id },
      data: { status: 'RUNNING', errorMessage: null },
    });

    try {
      const { connection, proxmoxConfig } = await this.resolveExecutionContext(
        orgId,
        action.serverId,
        built,
      );

      const capture = await this.snapshots.capture(
        action.type,
        built.params,
        connection,
        proxmoxConfig,
      );

      await this.writeLog({
        orgId,
        actionId: id,
        phase: 'PRECHECK',
        command: capture.precheckCommand,
        exitCode: capture.precheckExitCode,
        stdout: capture.precheckStdout,
        stderr: capture.precheckStderr,
      });

      await this.prisma.automationRollbackSnapshot.upsert({
        where: { actionId: id },
        update: { snapshot: this.snapshots.asJson(capture.snapshot) },
        create: {
          orgId,
          actionId: id,
          snapshot: this.snapshots.asJson(capture.snapshot),
        },
      });

      const execResult = await this.runBuilt(built, connection, proxmoxConfig);

      await this.writeLog({
        orgId,
        actionId: id,
        phase: 'EXECUTE',
        command: execResult.command,
        exitCode: execResult.exitCode,
        stdout: execResult.stdout,
        stderr: execResult.stderr,
      });

      if (execResult.exitCode !== 0) {
        throw new Error(
          execResult.stderr.trim() ||
            execResult.stdout.trim() ||
            `Command failed with exit code ${execResult.exitCode}`,
        );
      }

      const updated = await this.prisma.automationAction.update({
        where: { id },
        data: { status: 'SUCCEEDED', executedAt: new Date(), errorMessage: null },
        include: { ...ACTION_INCLUDE, logs: { orderBy: { startedAt: 'asc' } } },
      });

      await this.audit.record({
        action: 'automation.executed',
        orgId,
        actorUserId,
        details: { id, type: action.type },
      });

      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      const failed = await this.prisma.automationAction.update({
        where: { id },
        data: { status: 'FAILED', executedAt: new Date(), errorMessage: message },
        include: { ...ACTION_INCLUDE, logs: { orderBy: { startedAt: 'asc' } } },
      });

      await this.audit.record({
        action: 'automation.failed',
        orgId,
        actorUserId,
        details: { id, error: message },
      });

      return failed;
    }
  }

  async rollback(orgId: string, id: string, actorUserId: string) {
    const action = await this.requireStatus(orgId, id, ['SUCCEEDED']);
    const snapshotRow = await this.prisma.automationRollbackSnapshot.findUnique({
      where: { actionId: id },
    });

    if (!snapshotRow) {
      throw new BadRequestException('No rollback snapshot available for this action');
    }

    const snapshot = snapshotRow.snapshot as ActionParams;
    const rollback = buildRollbackCommand(action.type, snapshot);
    const builtForContext: BuiltCommand = {
      sshCommand: rollback.sshCommand,
      proxmox: rollback.proxmox
        ? { node: rollback.proxmox.node, vmid: rollback.proxmox.vmid }
        : undefined,
      params: snapshot,
    };

    const { connection, proxmoxConfig } = await this.resolveExecutionContext(
      orgId,
      action.serverId,
      builtForContext,
    );

    try {
      let command: string;
      let exitCode = 0;
      let stdout = '';
      let stderr = '';

      if (rollback.proxmox && proxmoxConfig) {
        const { node, vmid, action: vmAction } = rollback.proxmox;
        command = `POST /nodes/${node}/qemu/${vmid}/status/${vmAction}`;

        if (vmAction === 'start') {
          await this.proxmox.startVm(proxmoxConfig, node, vmid);
        } else {
          await this.proxmox.stopVm(proxmoxConfig, node, vmid);
        }
      } else if (rollback.sshCommand && connection) {
        command = rollback.sshCommand;
        const result = await this.ssh.run(connection, rollback.sshCommand);
        exitCode = result.exitCode;
        stdout = result.stdout;
        stderr = result.stderr;
      } else {
        throw new BadRequestException('Unable to resolve rollback execution path');
      }

      await this.writeLog({
        orgId,
        actionId: id,
        phase: 'ROLLBACK',
        command,
        exitCode,
        stdout,
        stderr,
      });

      if (exitCode !== 0) {
        throw new Error(stderr.trim() || stdout.trim() || `Rollback failed (${exitCode})`);
      }

      const updated = await this.prisma.automationAction.update({
        where: { id },
        data: { status: 'ROLLED_BACK', rolledBackAt: new Date(), errorMessage: null },
        include: { ...ACTION_INCLUDE, logs: { orderBy: { startedAt: 'asc' } } },
      });

      await this.audit.record({
        action: 'automation.rolled_back',
        orgId,
        actorUserId,
        details: { id },
      });

      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      await this.prisma.automationAction.update({
        where: { id },
        data: { errorMessage: `Rollback failed: ${message}` },
      });

      throw new BadRequestException(`Rollback failed: ${message}`);
    }
  }

  private async requireStatus(
    orgId: string,
    id: string,
    allowed: AutomationActionStatus[],
  ) {
    const action = await this.prisma.automationAction.findFirst({ where: { id, orgId } });

    if (!action) {
      throw new NotFoundException('Automation action not found');
    }

    if (!allowed.includes(action.status)) {
      throw new BadRequestException(
        `Action must be in status ${allowed.join(' or ')} (currently ${action.status})`,
      );
    }

    return action;
  }

  private async resolveExecutionContext(
    orgId: string,
    serverId: string,
    built: BuiltCommand,
  ): Promise<{ connection: SshConnection | null; proxmoxConfig: ProxmoxConfig | null }> {
    let proxmoxConfig: ProxmoxConfig | null = null;

    if (built.proxmox) {
      const source = await this.prisma.discoverySource.findFirst({
        where: { orgId, type: 'PROXMOX' },
        orderBy: { createdAt: 'asc' },
      });

      if (!source) {
        throw new BadRequestException(
          'RESTART_VM with node requires a Proxmox discovery source; omit node to use SSH qm reboot',
        );
      }

      proxmoxConfig = this.crypto.decryptJson<ProxmoxConfig>(source.encryptedConfig);
    }

    if (built.sshCommand) {
      const server = await this.servers.get(orgId, serverId);

      if (!server.sshKeyId || !server.sshUsername) {
        throw new BadRequestException(
          'Server needs an SSH username and SSH key before automation can run',
        );
      }

      const privateKey = await this.sshKeys.getDecryptedPrivateKey(orgId, server.sshKeyId);

      return {
        connection: {
          host: server.hostname,
          port: server.port,
          username: server.sshUsername,
          privateKey,
        },
        proxmoxConfig,
      };
    }

    return { connection: null, proxmoxConfig };
  }

  private async runBuilt(
    built: BuiltCommand,
    connection: SshConnection | null,
    proxmoxConfig: ProxmoxConfig | null,
  ): Promise<{ command: string; exitCode: number; stdout: string; stderr: string }> {
    if (built.proxmox) {
      if (!proxmoxConfig) {
        throw new BadRequestException('Proxmox configuration is required for this action');
      }

      const { node, vmid } = built.proxmox;
      const command = `POST /nodes/${node}/qemu/${vmid}/status/reboot`;
      await this.proxmox.rebootVm(proxmoxConfig, node, vmid);

      return { command, exitCode: 0, stdout: 'reboot requested', stderr: '' };
    }

    if (!built.sshCommand || !connection) {
      throw new BadRequestException('SSH command is required for this action');
    }

    const result = await this.ssh.run(connection, built.sshCommand);

    return {
      command: built.sshCommand,
      exitCode: result.exitCode,
      stdout: result.stdout,
      stderr: result.stderr,
    };
  }

  private async writeLog(input: {
    orgId: string;
    actionId: string;
    phase: AutomationLogPhase;
    command: string;
    exitCode: number;
    stdout: string;
    stderr: string;
  }) {
    const now = new Date();

    await this.prisma.automationExecutionLog.create({
      data: {
        orgId: input.orgId,
        actionId: input.actionId,
        phase: input.phase,
        command: input.command,
        exitCode: input.exitCode,
        stdout: input.stdout.slice(0, 50_000),
        stderr: input.stderr.slice(0, 50_000),
        startedAt: now,
        finishedAt: now,
      },
    });
  }
}
